"""Build the static policy lab from dated, versioned sources."""

from collections import defaultdict, Counter
from audit_stats import match
from scipy.optimize import linprog
import numpy as np
import json, sys, base64, gzip, hashlib
from audit_data import root, read
from pack import core
import nordic

api = root / "api"
year = "2025"


def serialize(x):
    return json.dumps(
        x, ensure_ascii=False, separators=(",", ":"), allow_nan=False, sort_keys=True
    ).encode()


def put(path, obj):
    f = api / path
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_bytes(serialize(obj))


def envelope(target, pool):
    # Compare only to OTHER units. VRS, one input, two output constraints.
    if not pool:
        return None
    a = np.array(list(pool.values()), float)
    t = np.array(target, dtype=float)
    if np.any(a < 0) or t[0] <= 0 or np.any(a[:, 0] <= 0) or np.any(t[1:] < 0):
        raise ValueError("negative or missing DEA input")
    scale = np.maximum(1, t[1:])
    result = linprog(
        a[:, 0] / t[0],
        A_ub=-a[:, 1:].T / scale[:, None],
        b_ub=-t[1:] / scale,
        A_eq=np.ones((1, len(pool))),
        b_eq=[1.0],
        bounds=(0, None),
        method="highs",
    )
    if result.status == 2:
        return None
    if not result.success:
        raise ValueError(result.message)
    weights = {k: round(float(w), 9) for k, w in zip(pool, result.x) if w > 1e-8}
    if not np.all(result.x @ a[:, 1:] + 1e-6 * scale >= t[1:]):
        raise ValueError("infeasible reference")
    return float(result.fun), weights


def compare(target, pool, minimum):
    if not target:
        return dict(reason="missing")
    if len(pool) < minimum:
        return dict(reason="few", n=len(pool))
    fit = envelope(target, pool)
    if fit is None:
        return dict(reason="outside", n=len(pool))
    ratio, weights = fit
    sensitivity = [min(1.0, ratio)]
    failed = 0
    # Leaving out non-binding peers preserves the original optimum.
    for key in weights:
        z = envelope(target, {k: v for k, v in pool.items() if k != key})
        if z is None:
            failed += 1
        else:
            sensitivity.append(min(1, z[0]))
    return dict(
        n=len(pool),
        ratio=round(min(1, ratio), 8),
        reference=round(target[0] * ratio, 2),
        weights=weights,
        high=round(max(sensitivity), 8),
        failed=failed,
    )


def health(r):
    if (
        not r
        or not r["days"]
        or not r["cost"]
        or any(r[x] is None for x in ("doctor", "exam"))
    ):
        return None
    if not (0 <= r["exam"] <= 100 and r["doctor"] >= 0):
        return None
    return [r["cost"] / r["days"], r["doctor"], r["exam"]]


def municipalities(a):
    raw = a["towns"]
    index = {}
    for k, t in sorted(raw.items()):
        r = t["series"].get(year)
        peers = {i: health(raw[i]["series"][year]) for i in t.get("peers", [])}
        peers = {i: v for i, v in peers.items() if v}
        fit = compare(health(r), peers, 8)
        if fit.get("weights"):
            fit["gap"] = round(r["cost"] * (1 - fit["ratio"]))
        index[k] = dict(
            name=t["name"],
            day=r["realDay"] if r else None,
            score=fit.get("ratio"),
            gap=fit.get("gap"),
        )
        doc = dict(
            id=k,
            year=2025,
            name=t["name"],
            org=(a["contacts"].get(k) or [None])[0],
            series=t["series"],
            model=fit,
            peers={
                i: dict(name=raw[i]["name"], **raw[i]["series"][year]) for i in peers
            },
            sources=["12367", "12292", "12209", "12293", "11805"],
        )
        put(f"kommuner/{k}/2025.json", doc)
    put("kommuner/index.json", index)
    print(
        "Municipal DEA",
        sum(r["score"] != None for r in index.values()),
        "of",
        len(index),
    )


def agencies(a, results):
    units = {}
    index = {}
    for k, e in a["entities"].items():
        if year not in e["years"]:
            continue
        m = results[k]["metrics"]
        record = e["years"][year]
        index[k] = e["name"]
        put(
            f"virksomheter/{k}/2025.json",
            dict(
                id=k,
                name=e["name"],
                year=2025,
                operations=record,
                task=results[k]["task"],
                metrics=m,
                warning=e.get("warning"),
                observations=[r["id"] for r in a["findings"] if r["key"] == k],
            ),
        )
        if "universitet" not in e["name"].lower() or record["basis"] != "srs":
            continue
        vals = {row["name"]: row["values"].get(year) for row in m}
        v = [
            record["nominal"],
            vals.get("Avlagte studiepoeng (teller i DBH 14)"),
            vals.get("Publiseringspoeng (teller i DBH 6)"),
        ]
        if all(n and n > 0 for n in v):
            units[k] = dict(
                name=e["name"],
                values=v,
                rating=vals.get("Studentenes vurdering av studiekvaliteten"),
                sources=list(dict.fromkeys(x["src"] for x in m)),
            )
    for k, u in units.items():
        u["model"] = compare(
            u["values"], {i: t["values"] for i, t in units.items() if i != k}, 8
        )
    put("virksomheter/index.json", index)
    put("universiteter.json", units)
    print(
        "Universities",
        len(units),
        Counter(u["model"].get("reason", "ok") for u in units.values()),
    )


def convergence(towns, price):
    # Rebuild peer sets separately within each year. Use identical reporting units for totals.
    estimates = {}
    for y in range(2021, 2026):
        key = str(y)
        pool = {
            k: dict(series={year: t["series"][key]})
            for k, t in towns.items()
            if key in t["series"]
        }
        match(pool)
        estimates[y] = {}
        for k, t in pool.items():
            r = t["series"][year]
            target = health(r)
            peers = {i: health(pool[i]["series"][year]) for i in t.get("peers", [])}
            valid = {i: v for i, v in peers.items() if v}
            if not target or len(valid) < 8:
                continue
            fit = envelope(target, valid)
            if fit:
                cost = round(r["cost"] * price(y))
                estimates[y][k] = [cost, round(cost * min(1.0, fit[0]))]
    common = sorted(set.intersection(*(set(e) for e in estimates.values())))
    if not common:
        raise ValueError("No balanced municipal panel")
    return [
        [y, sum(e[k][0] for k in common), sum(e[k][1] for k in common)]
        for y, e in estimates.items()
    ], common


def series(a, c):
    price = lambda y: 100 / c["cpi"][int(y) - 2010]
    operations = []
    for i in range(2010, 2026):
        y = str(i)
        rows = {
            k: r[y]["r"]
            for k, r in c["posts"].items()
            if int(k) < 300000
            and core(int(k))
            and int(k) % 100 < 30
            and r.get(y, {}).get("r") is not None
        }
        operations.append([i, round(sum(rows.values()) * price(y)), len(rows)])
        put(
            f"statsregnskap/{y}.json",
            dict(
                year=i,
                cpi=c["cpi"][i - 2010],
                source=c["sources"]["inputs/" + y + ".html"],
                posts={
                    k.zfill(6): s[y]
                    for k, s in c["posts"].items()
                    if y in s and "r" in s[y]
                },
            ),
        )
    # Balanced sample throughout the fixed-price counterfactual.
    units = {
        k: t
        for k, t in a["towns"].items()
        if all(str(y) in t["series"] for y in range(2017, 2026))
    }
    rows = []
    for i in range(2017, 2026):
        value = reference = 0
        for t in units.values():
            b = t["series"]["2017"]
            r = t["series"][str(i)]
            value += r["cost"] * price(i)
            reference += b["cost"] * price(2017) * r["days"] / b["days"]
        rows.append([i, round(value), round(reference)])
    group = read("pattern")["state"]
    leaders = []
    for pos in range(3):
        observed = alternative = 0
        for t in group:
            start = t["years"][0]
            z = t["years"][pos]
            if start[3] <= start[4]:
                raise ValueError("No other employees")
            observed += z[4]
            alternative += start[4] * (z[3] - z[4]) / (start[3] - start[4])
        leaders.append([2023 + pos, observed, round(alternative, 1)])
    frontier, matched = convergence(a["towns"], price)
    print("Matched panel", len(matched))
    put(
        "historikk.json",
        dict(
            operations=operations,
            frontier=frontier,
            matched=matched,
            care=rows,
            towns=sorted(units),
            leaders=leaders,
            agencies=[v["key"] for v in group],
        ),
    )


def scenarios(c, a):
    # Separate accounting lines and disjoint sets of budget items.
    rows = defaultdict(list)

    def add(key, code, name, amount):
        if amount:
            rows[key].append([code, name, round(amount, 2)])

    for k, t in c["posts"].items():
        n = int(k)
        p = n % 100
        if n >= 300000 or not core(n) or year not in t:
            continue
        r = t[year]
        value = r.get("r")
        if value is None:
            continue
        name = r["c"] + " · " + r["n"]
        if p < 30:
            for label, v in c["arts"][year].get(k, [{}, {}])[1].items():
                if not label[:3].isdigit():
                    continue
                account = int(label[:3])
                if 670 <= account <= 673:
                    key = "consult"
                elif 630 <= account <= 669 or 680 <= account <= 699:
                    key = "purchase"
                else:
                    continue
                add(key, k.zfill(6) + "/" + str(account), name + " · " + label, v)
        elif p < 50:
            add("investment", k.zfill(6), name, value)
        elif 60 <= p < 70:
            add("municipal", k.zfill(6), name, value)
        elif 70 <= p < 90:
            add("transfer", k.zfill(6), name, value)
    staff = read("staff")["org"]
    jobs = 0
    for k, e in a["entities"].items():
        r = e["years"].get(year, {})
        if not r.get("complete") or r["basis"] != "cash" or not r.get("staff"):
            continue
        payroll = staff[k]["series"][year]
        if payroll["net"] or payroll["f"] + payroll["m"] <= 0:
            continue
        pay = sum(
            amt
            for code, amt in payroll.get("posts", {}).items()
            if 0 < int(code) < 300000 and int(code) % 100 < 30 and core(int(code))
        )
        if pay <= 0:
            continue
        jobs += r["staff"]
        add("wage", k, e["name"], pay)
    totals = {k: round(sum(r[-1] for r in rs)) for k, rs in rows.items()}
    for k, rs in rows.items():
        put("grunnlag/" + k + ".json", sorted(rs, key=lambda x: -x[-1]))
    put(
        "scenario.json",
        dict(
            year=2025, values=totals, fte=jobs, source=c["sources"]["inputs/2025.html"]
        ),
    )
    print("Base", totals, jobs)


def publish():
    files = {}
    offline = {}
    for path in sorted(api.rglob("*.json")):
        if path == api / "index.json":
            continue
        key = path.relative_to(api).as_posix()
        data = path.read_bytes()
        files[key] = hashlib.sha256(data).hexdigest()
        if not key.startswith(("statsregnskap/", "virksomheter/")):
            offline[key] = json.loads(data)
    manifest = dict(
        schema=1,
        year=2025,
        files=files,
        version=hashlib.sha256(serialize(files)).hexdigest()[:16],
    )
    put("index.json", manifest)
    offline["index.json"] = dict(schema=1, version=manifest["version"])
    payload = base64.b64encode(gzip.compress(serialize(offline), mtime=0)).decode()
    (root / "analyse/local.js").write_text('window.labData="' + payload + '";\n')
    print("Endpoints", len(files), manifest["version"])


if __name__ == "__main__":
    a, c, r = map(read, ["audit", "core", "result"])
    put("norden.json", nordic.build("--refresh" in sys.argv))
    municipalities(a)
    agencies(a, r)
    series(a, c)
    scenarios(c, a)
    publish()
