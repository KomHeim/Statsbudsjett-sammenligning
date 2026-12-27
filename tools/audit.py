"""Build the audit view from the versioned panels and monthly DFØ inputs."""

import argparse, json
from datetime import date
from collections import Counter
from statistics import median
from audit_data import contacts, ledger, read, digest, end, root, schema
from audit_stats import analyze
from pack import write


def change(a, b):
    return 100 * (b / a - 1) if a and a > 0 and b is not None else None


def seasonal(values):
    baseline = median(values[:-1])
    mad = median(abs(v - baseline) for v in values[:-1])
    delta = values[-1] - baseline
    score = 0.67448975 * delta / mad if mad > 1e-9 else None
    return dict(
        ref=baseline,
        actual=values[-1],
        mad=mad,
        z=score,
        alert=delta >= 2 and score is not None and score >= 3.5,
    )


def raised(series):
    if len(series) != 6 or min(series) <= 0:
        return False
    before = median(series[:3])
    return (
        series[3] >= before * 1.25
        and min(series[4:]) >= before * 1.20
        and min(series[3:]) - before >= 10_000_000
    )


def continuous(rows):
    return (
        all(r and r["complete"] for r in rows)
        and len({name.casefold() for r in rows for name in r["names"]}) == 1
    )


def screen(core, staff, results, ledger_data, municipalities):
    latest_year = max(map(int, ledger_data))
    findings = []
    entities = {}
    prices = {str(y): 100 / core["cpi"][y - 2010] for y in range(2010, 2028)}
    counters = Counter()

    def add(kind, key, name, y, ref, actual, unit, amount, **extra):
        findings.append(
            dict(
                id=f"{kind}-{key}-{y}",
                kind=kind,
                key=key,
                name=name,
                year=y,
                reference=ref,
                actual=actual,
                unit=unit,
                amount=amount,
                **extra,
            )
        )

    for k, d in results.items():
        history = {}
        state = entities[k] = dict(name=d["name"], years=history)
        for y, cost in d["costs"].items():
            info = staff[k]["series"][y]
            r = history[y] = dict(
                nominal=cost,
                real=round(cost * prices[y]),
                basis="srs" if info["net"] else "cash",
                staff=info.get("n"),
            )
            if info["net"]:
                continue
            item = ledger_data[y]["rows"].get(k)
            if (
                not item
                or abs(sum(v for v in item["months"] if v is not None) - cost * 100)
                > 50
            ):
                raise ValueError(f"Annual reconciliation failed {k} {y}")
            counters["matched"] += 1
        for y, source in ledger_data.items():
            row = source["rows"].get(k)
            if (
                not row
                or (y not in history and int(y) <= end)
                or history.get(y, {}).get("basis") == "srs"
            ):
                continue
            cents = row["months"]
            total = sum(x for x in cents if x is not None)
            r = history.setdefault(
                y,
                dict(
                    nominal=total / 100,
                    real=round(total / 100 * prices[y]),
                    basis="cash",
                ),
            )
            complete = all(x != None and x >= 0 for x in cents) and total > 0
            r.update(
                months=[v / 100 if v != None else None for v in cents],
                names=row["names"],
                departments=row["departments"],
                complete=complete,
                posts={p: v / 100 for p, v in row["posts"].items() if v},
            )
            if int(y) >= 2019 and total > 0:
                r["accounts"] = {a: v / 100 for a, v in row["consultants"].items()}
                r["consult"] = sum(row["consultants"].values()) / 100
                r["share"] = 100 * sum(row["consultants"].values()) / total
            if complete and len(cents) == 12 and int(y) <= end:
                r["dec"] = 100 * cents[-1] / total

        def cash(a, b):
            return [
                (
                    history.get(str(y))
                    if history.get(str(y), {}).get("basis") == "cash"
                    else None
                )
                for y in range(a, b + 1)
            ]

        for y in range(2021, end + 1):
            window = cash(y - 5, y)
            if continuous(window):
                counters["dec" + str(y)] += 1
                s = seasonal([v["dec"] for v in window])
                r = history[str(y)]
                r["season"] = s
                if s["alert"]:
                    add(
                        "dec",
                        k,
                        d["name"],
                        y,
                        s["ref"],
                        r["dec"],
                        "%",
                        r["months"][11] - r["nominal"] * s["ref"] / 100,
                        z=s["z"],
                        mad=s["mad"],
                    )
            short = window[-3:]
            if (
                continuous(short)
                and all(r["share"] >= 10 for r in short)
                and short[-1]["consult"] >= 1000000
            ):
                add(
                    "consult",
                    k,
                    d["name"],
                    y,
                    10,
                    short[-1]["share"],
                    "%",
                    short[-1]["consult"],
                )
        prev, latest = cash(latest_year - 1, latest_year)
        if continuous([prev, latest]):
            n = len(latest["months"])
            prior = sum(prev["months"][:n]) * prices[str(latest_year - 1)]
            now = latest["real"]
            growth = change(prior, now)
            state["latest"] = dict(months=n, previous=prior, current=now, growth=growth)
            if str(latest_year - 2) not in history:
                state["warning"] = (
                    "Kort historikk. Første registrerte driftsår kan være et oppstartsår."
                )
            if latest_year == 2026 and k in {"986105174", "916075855"}:
                state["warning"] = (
                    "Forsvarsreformen F25 flyttet ansvar for innkjøp og vedlikehold. En direkte sammenligning kan være misvisende."
                )
                state["warningUrl"] = (
                    "https://www.regjeringen.no/no/dokumenter/prop.-1-s-20262027/id3175722/?ch=2#kap3-p362"
                )
            if latest_year == 2026 and k == "974761424":
                state["warning"] = (
                    "Undersøk hvordan overføring av digitale oppgaver til DIO påvirket kostnadene."
                )
            if (
                growth is not None
                and growth > 15
                and now - prior > 10_000_000
                and not state.get("warning")
            ):
                add(
                    "current",
                    k,
                    d["name"],
                    latest_year,
                    prior,
                    now,
                    "kr",
                    now - prior,
                    months=n,
                )
        a, b = history.get("2024"), history.get("2025")
        if not b:
            continue
        counters["active"] += 1
        valid = a and a["basis"] == b["basis"] and min(a["real"], b["real"]) > 0
        if not valid:
            state["reason"] = "Mangler sammenlignbar drift"
            continue
        counters["pairs"] += 1
        weights = [
            m
            for m in d["metrics"]
            if m["kind"] != "context" and {"2024", "2025"} <= m["values"].keys()
        ]
        state["measures"] = len(weights)
        state["growth"] = change(a["real"], b["real"])
        if not weights:
            add("gap", k, d["name"], end, 1, 0, "mål", b["nominal"])
        elif all(m["kind"] == "volume" for m in weights):
            add("activity", k, d["name"], end, 1, 0, "mål", b["nominal"])
        product = []
        for m in weights:
            if m["kind"] != "volume" or m["unit"] == "indeks":
                continue
            x, z = m["values"]["2024"], m["values"]["2025"]
            if x <= 0 or z <= 0:
                continue
            ratio = change(x / a["real"], z / b["real"])
            product.append(
                dict(
                    name=m["name"], x=x, z=z, unit=m["unit"], change=ratio, src=m["src"]
                )
            )
        if product:
            state["outputs"] = product
            if state["growth"] > 5 and all(v["change"] < -5 for v in product):
                add(
                    "output",
                    k,
                    d["name"],
                    end,
                    0,
                    max(v["change"] for v in product),
                    "%",
                    b["real"] - a["real"],
                )
    budget = {}
    for k, rows in core["posts"].items():
        if (
            int(k) >= 300000
            or int(k) % 100 >= 90
            or int(k) // 100 in (2440, 2442, 2800)
        ):
            continue
        for y in range(2015, 2026):
            seq = [rows.get(str(n), {}) for n in range(y - 5, y + 1)]
            if not all((r.get("b") or 0) > 0 and r.get("r") != None for r in seq):
                continue
            if len({(r["c"].casefold(), r["n"].casefold()) for r in seq}) != 1:
                continue
            real = [
                round(r["b"] * prices[str(n)]) for n, r in zip(range(y - 5, y + 1), seq)
            ]
            if not raised(real):
                continue
            counters["steps"] += 1
            # One latest window per chapter/post, never sum overlapping observations.
            budget[k] = (y, seq, real)
    for k, (y, seq, real) in budget.items():
        name = seq[-1]["c"] + " · " + seq[-1]["n"]
        base = median(real[:3])
        add("step", k, name, y, base, real[-1], "kr", real[-1] - base, budget=real)
    for k, t in municipalities.items():
        r = t["series"].get("2025")
        if not r or not t.get("frontier"):
            continue
        if r["realDay"] > t["ci"][1] and r["realDay"] > 1.15 * t["median"]:
            add(
                "peer",
                k,
                t["name"],
                end,
                t["median"],
                r["realDay"],
                "kr/døgn",
                r["cost"],
            )
    if len({f["id"] for f in findings}) != len(findings):
        raise ValueError("Duplicate observation")
    findings.sort(key=lambda f: (-f["year"], f["kind"], -f["amount"]))
    return entities, findings, counters


def build(refresh):
    core = read("core")
    book = ledger(refresh)
    tests, towns = analyze(
        read("municipal"), read("service"), lambda y: 100 / core["cpi"][y - 2010]
    )
    entities, flags, coverage = screen(
        core, read("staff")["org"], read("result"), book, towns
    )
    sources = {
        y: {k: v for k, v in src.items() if k != "rows"} for y, src in book.items()
    }
    inputs = {
        p.name: digest(p.read_bytes())
        for p in sorted((root / "data").glob("*Data*.js"))
        if not p.name.startswith("audit")
    }
    code = {
        p.name: digest(p.read_bytes())
        for p in sorted((root / "tools").glob("audit*.py"))
    }
    version = digest(
        json.dumps([inputs, sources, schema, code], sort_keys=True).encode()
    )[:12]
    directory = contacts(entities, refresh)
    previous = read("audit") if (root / "data/auditData00.js").exists() else {}
    if refresh and previous:
        old = previous["latest"]
        current = max(map(int, book))
        if (current, book[str(current)]["months"]) < (
            old,
            previous["sources"][str(old)]["months"],
        ):
            raise ValueError("The DFØ period went backwards")
        if len(directory) < 0.95 * len(previous["contacts"]):
            raise ValueError("Contact lookup incomplete")
    modified = (
        previous.get("updated")
        if previous.get("version") == version and previous.get("contacts") == directory
        else None
    )
    print("Contacts", len(directory))
    report = dict(
        updated=modified or date.today().isoformat(),
        contacts=directory,
        latest=max(map(int, book)),
        code=code,
        version=version,
        schema=schema,
        inputs=inputs,
        sources=sources,
        coverage=coverage,
        entities=entities,
        findings=flags,
        towns=towns,
        tests=tests,
    )
    print(coverage, Counter(f["kind"] for f in flags))
    print(
        [
            (
                t["key"],
                (t["discovery"] or {}).get("rho"),
                (t["validation"] or {}).get("rho"),
                (t["validation"] or {}).get("q"),
            )
            for t in tests
        ]
    )
    json.dumps(report, allow_nan=False)
    write("auditData", report)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--refresh", action="store_true")
    build(p.parse_args().refresh)
