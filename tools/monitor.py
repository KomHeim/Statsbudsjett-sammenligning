"""Cross-source screening and append-only weekly GitHub Pages publications."""

import base64, gzip, json, math
from collections import defaultdict, Counter
from datetime import datetime, timezone
from xml.etree import ElementTree as ET
from audit_data import read, root, end
from pack import core
from audit_stats import questions, expense, test, adjust
from audit import change

site = "https://komheim.github.io/Statsbudsjett-sammenligning/"
home = root / "oversikt"
reports = root / "rapporter"
labels = {
    "dec": "Desemberandel",
    "step": "Budsjettløft",
    "consult": "Konsulentandel",
    "gap": "Mangler resultatmål i utvalget",
    "activity": "Kun aktivitetsmål",
    "current": "Vekst hittil i år",
    "peer": "Kostnad per døgn",
    "output": "Lavere aktivitet per krone",
}


def encode(x):
    return json.dumps(
        x, ensure_ascii=False, allow_nan=False, sort_keys=True, separators=(",", ":")
    ).encode()


def discover(towns, services, cpi):
    # Generate combinations only within a matching service, never across sectors.
    targets = {f: area for f, _, _, area in questions}
    metrics = defaultdict(list)
    for f, m, *_ in questions:
        metrics[f].append(m)
    for f, extra in {
        "253": ["12209_8"],
        "232": ["infant", "midwife"],
        "0": ["13502_4"],
        "1": ["12255_6", "12255_7"],
    }.items():
        metrics[f] += extra
    out = []
    for f, area in targets.items():
        for m in metrics[f]:
            table, label = services["labels"][m]
            idx = services["keys"].index(m)
            for x in ["Drift per innbygger", "Lønn per innbygger", "Lønnsandel"]:
                h = dict(area=area, field=f, metric=m, label=label, table=table, x=x)
                for start, phase in [(2022, "early"), (2024, "late")]:
                    sample = []
                    total = 0
                    for k, town in sorted(towns.items()):
                        pair = []
                        for y in [start, start + 1]:
                            row = town["series"].get(str(y))
                            svc = services["rows"].get(k, {}).get(str(y))
                            if not row or not svc or svc[idx] is None or not row["pop"]:
                                break
                            cost = expense(row, f)
                            pay = expense(row, f, True)
                            if (cost or 0) <= 0 or (
                                x != "Drift per innbygger" and (pay or 0) <= 0
                            ):
                                break
                            val = (
                                100 * pay / cost
                                if x == "Lønnsandel"
                                else (cost if x == "Drift per innbygger" else pay)
                                * 100
                                / cpi[y - 2010]
                                / row["pop"]
                            )
                            pair.append((val, svc[idx], row["pop"], row["code"], cost))
                        if len(pair) != 2:
                            continue
                        a, b = pair
                        if a[3] != b[3]:
                            continue
                        sample.append(
                            (
                                (
                                    b[0] - a[0]
                                    if x == "Lønnsandel"
                                    else change(a[0], b[0])
                                ),
                                b[1] - a[1],
                                a[2],
                            )
                        )
                        total += b[4] * 1000
                    h[phase] = test(sample, start * 100 + len(out))
                    h[phase + "N"] = len(sample)
                    if phase == "late":
                        h["base"] = total if sample else None
                out.append(h)
    for phase in ["early", "late"]:
        for r, q in zip(out, adjust([(r[phase] or {}).get("p", 1) for r in out])):
            if r[phase]:
                r[phase]["q"] = q
    for h in out:
        a, b = h["early"], h["late"]
        h["repeat"] = bool(
            a and b and max(a["q"], b["q"]) <= 0.05 and a["rho"] * b["rho"] > 0
        )
    return sorted(
        out,
        key=lambda r: (
            not r["repeat"],
            (r["early"] or {}).get("p", 1),
            -(r["base"] or 0),
        ),
    )


def decompose(a, b, factor):
    if (
        not a
        or not b
        or any(
            r["basis"] != "cash"
            or not r.get("complete")
            or not r.get("n")
            or (r.get("pay") or 0) <= 0
            or r.get("consult") is None
            for r in [a, b]
        )
    ):
        return None
    diff = b["nominal"] - a["nominal"]
    inflation = a["nominal"] * (factor - 1)
    fte = a["pay"] * factor * (b["n"] / a["n"] - 1)
    rate = b["pay"] - a["pay"] * factor - fte
    consulting = b["consult"] - factor * a["consult"]
    residual = diff - inflation - fte - rate - consulting
    return dict(
        inflation=inflation,
        fte=fte,
        rate=rate,
        consulting=consulting,
        residual=residual,
        diff=diff,
    )


def worsens(m):
    if m["kind"] not in ("quality", "time", "error", "backlog", "adverse"):
        return False
    a, b = [m["values"].get(y) for y in ("2024", "2025")]
    if a is None or b is None or a < 0:
        return False
    delta = b - a if m["unit"] == "%" or not a else change(a, b)
    return delta * (-1 if m["kind"] == "quality" else 1) > (
        0.5 if m["unit"] == "%" else 2 if a else 0
    )


def agencies(audit, cpi, results):
    staff = read("staff")["org"]
    out = {}
    for k, e in audit["entities"].items():
        years = {}
        for y, r in e["years"].items():
            if int(y) > end:
                continue
            s = staff[k]["series"][y]
            row = years[y] = {
                key: r.get(key)
                for key in ["nominal", "real", "basis", "consult", "complete", "share"]
            }
            row.update({key: s.get(key) for key in ["n", "leaders", "f", "m", "o"]})
            # Restrict wages to DFØ operating posts actually present on this entity.
            scope = {int(p) for p in r.get("posts", {})}
            pay = sum(
                v
                for p, v in s.get("posts", {}).items()
                if int(p) in scope and int(p) > 0
            )
            row["pay"] = pay if pay > 0 else None
        a, b = years.get("2024"), years.get("2025")
        metrics = results[k]["metrics"]
        out[k] = dict(
            name=e["name"],
            years=years,
            task=results[k]["task"],
            metrics=metrics,
            growth=e.get("growth"),
            warning=e.get("warning") or e.get("reason"),
            drivers=decompose(a, b, cpi[15] / cpi[14]),
            worse=[m["name"] for m in metrics if worsens(m)],
        )
    return out


def rate(f, audit):
    money = round(min(100, max(0, 20 * math.log10(max(1, abs(f["amount"])) / 100000))))
    signal = round(min(100, abs(f["z"]) * 10)) if f.get("z") is not None else None
    k = f["key"]
    if f["kind"] == "step":
        coverage = sum(v is not None for v in f["budget"]) / 6
    elif f["kind"] == "peer":
        t = audit["towns"][k]["series"][str(f["year"])]
        coverage = (
            sum(
                t.get(field) is not None
                for field in ("cost", "days", "old", "short", "doctor", "exam")
            )
            / 6
        )
    else:
        years = audit["entities"][k]["years"]
        seq = [years.get(str(y), {}) for y in range(f["year"] - 2, f["year"] + 1)]
        coverage = (
            sum(
                (
                    bool(r.get("complete"))
                    if r.get("basis") == "cash"
                    else bool(r.get("real"))
                )
                for r in seq
            )
            / 3
        )
    quality = round(100 * coverage)
    priority = round(
        (money * 0.6 + quality * 0.25 + (signal or 0) * 0.15)
        / (0.85 if signal is None else 1)
    )
    return dict(money=money, signal=signal, quality=quality, priority=priority)


def treasury(c):
    summary = {}
    for y in ("2024", "2025"):
        vals = [
            r[y]
            for k, r in c["posts"].items()
            if int(k) < 300000 and core(int(k)) and y in r
        ]
        summary[y] = {
            field: sum(v[field] for v in vals if v.get(field) != None)
            for field in ["b", "r"]
        }
    summary["growth"] = change(
        summary["2024"]["r"] * c["cpi"][15] / c["cpi"][14], summary["2025"]["r"]
    )
    posts = {}
    for k, d in c["posts"].items():
        names = d.get("2025") or next(
            (v for y, v in sorted(d.items(), reverse=True) if v.get("c")), None
        )
        if names:
            posts[k] = [
                names["c"],
                names.get("n"),
                d.get("2025", {}).get("b"),
                int(k) < 300000 and core(int(k)),
            ]
    return summary, posts


def procurement():
    f = read("flow")
    names = {}
    vendors = defaultdict(Counter)
    for r in f["rows"]:
        if r.get("forward") or r["kind"] != "ted" or not r["date"].startswith("2025"):
            continue
        names[r["buyer"]] = r["source"]
        names[r["recipient"]] = r["name"]
        if (r["value"] or 0) > 0:
            vendors[r["buyer"]][r["recipient"]] += r["value"]
    out = {}
    for key, (n, size, total, hhi, top, part) in f["stats"].items():
        kind, y, k = key.split("/")
        if kind == "ted" and y == "2025" and n >= 5:
            out[k] = dict(
                name=names.get(k, k),
                n=n,
                size=size,
                total=total,
                hhi=hhi,
                top=names.get(top, top),
                share=part,
                links=[[names.get(j, j), v] for j, v in vendors[k].most_common(5)],
            )
    return out


def snapshot(c, results, findings, delivery, entities, audit):
    rows = {
        "Post": {
            f"{k}/{y}": [r.get("b"), r.get("r")]
            for k, series in c["posts"].items()
            for y, r in series.items()
            if r.get("r") != None or r.get("b") != None
        },
        "Månedsføring": {
            f"{k}/{y}": r["months"]
            for k, e in audit["entities"].items()
            for y, r in e["years"].items()
            if r.get("months")
        },
        "Drift": {
            f"{k}/{y}": r["nominal"]
            for k, e in entities.items()
            for y, r in e["years"].items()
        },
        "Indikator": {
            f"{k}/{m['name']}": [m["unit"], m["kind"], m["values"]]
            for k, e in results.items()
            for m in e["metrics"]
        },
        "Mål": {
            f"{r['org']}/{r['name']}": [r["plan"], r["result"], r["unit"], r["date"]]
            for r in delivery
        },
        "Observasjon": {
            f["id"]: [f["name"], f["reference"], f["actual"], f["amount"]]
            for f in findings
        },
    }
    return rows


def compare(old, new):
    changes = []
    if old is not None:
        for group, rows in new.items():
            prior = old[group]
            for key in sorted(prior.keys() | rows.keys()):
                if prior.get(key) == rows.get(key):
                    continue
                status = (
                    "ny"
                    if key not in prior
                    else "utgått" if key not in rows else "endret"
                )
                changes.append(
                    dict(
                        group=group,
                        key=key,
                        status=status,
                        before=prior.get(key),
                        after=rows.get(key),
                    )
                )
    return changes


def publish(data, rows, now):
    index = reports / "index.json"
    state = home / "grunnlag.json.gz"
    history = json.loads(index.read_bytes()) if index.exists() else []
    previous = json.loads(gzip.decompress(state.read_bytes())) if history else None
    diff = compare(previous, rows)
    week = now.strftime("%G-W%V")
    date = now.date().isoformat()
    first = not history
    prior_report = (
        json.loads((reports / (history[0]["id"] + ".json")).read_bytes())
        if history
        else {}
    )
    same_result = (
        prior_report.get("tests") == data["tests"]
        and prior_report.get("findings") == data["findings"]
    )
    if history and history[0]["id"].startswith(week) and not diff and same_result:
        record = history[0]
    else:
        n = sum(r["id"].startswith(week) for r in history)
        slug = week + (f"-{n+1}" if n else "")
        events = [d for d in diff if d["group"] == "Observasjon"]
        counts = Counter(e["status"] for e in events)
        text = (
            "Første måling. Ingen tidligere rapport å sammenligne med."
            if first
            else f"{counts['ny']} nye, {counts['endret']} endrede og {counts['utgått']} utgåtte observasjoner siden {history[0]['id']}. {len(diff)-len(events)} andre endringer i grunnlaget."
        )
        record = dict(
            id=slug,
            date=date,
            summary=text,
            total=len(data["findings"]),
            changes=len(diff),
        )
        history.insert(0, record)
        (reports / (slug + ".json")).write_bytes(
            encode(
                dict(
                    report=record,
                    sourceVersion=data["version"],
                    updated=data["updated"],
                    changes=diff,
                    findings=data["findings"],
                    tests=data["tests"],
                )
            )
        )
        md = [
            f"# Offentlig ressursbruk · {slug}",
            date,
            text,
            f"{record['total']} observasjoner. {sum(h['repeat'] for h in data['tests'])} av {len(data['tests'])} sammenhenger oppfylte begge testkravene.",
            "Utgått betyr at observasjonen ikke lenger er i utvalget. Endret dekning eller nye definisjoner kan forklare dette.",
            "## Endringer i observasjoner",
        ]
        for d in events[:100]:
            md.append(
                f"- {d['status'].capitalize()} · {d['key']} · {(d['after'] or d['before'])[0]}"
            )
        if not events:
            md.append("Ingen registrerte endringer.")
        md += [
            "## Ti prioriterte kontroller",
            "Beløpene beskriver ulike grunnlag, fra berørt drift til differanser. De kan ikke summeres eller tolkes som innsparinger.",
        ]
        for f in data["findings"][:10]:
            amount = f"{round(f['amount']):,}".replace(",", " ")
            md.append(
                f"- [{f['name']}]({site}index.html#revisjon/sak/{f['id']}) · {labels[f['kind']]} · {f['year']} · {amount} kr · prioritet {f['priority']}/100"
            )
        md.append(
            f"[Alle tall og endringer]({site}rapporter/{slug}.json) · [Beregningsmetode](https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/OVERSIKT.md)"
        )
        (reports / (slug + ".md")).write_text("\n\n".join(md) + "\n")
        index.write_bytes(encode(history))
        state.write_bytes(gzip.compress(encode(rows), mtime=0))
    data["history"] = history
    data["changes"] = json.loads((reports / (record["id"] + ".json")).read_bytes())[
        "changes"
    ]
    data["seen"] = {}
    for h in history:
        path = reports / (h["id"] + ".json")
        for f in json.loads(path.read_bytes())["findings"]:
            data["seen"].setdefault(f["id"], []).append(h["id"])
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    for tag, v in dict(
        title="Offentlig ressursbruk · ukesrapport",
        link=site + "oversikt/",
        description="Observasjoner fra statsregnskapet og kommunene",
        language="nb",
    ).items():
        ET.SubElement(channel, tag).text = v
    for h in history[:52]:
        item = ET.SubElement(channel, "item")
        link = site + "oversikt/index.html#rapport/" + h["id"]
        for tag, v in dict(
            title="Ukesrapport " + h["id"],
            link=link,
            guid=link,
            description=h["summary"],
        ).items():
            ET.SubElement(item, tag).text = v
    (home / "feed.xml").write_bytes(
        ET.tostring(rss, encoding="utf-8", xml_declaration=True)
    )
    packed = base64.b64encode(gzip.compress(encode(data), mtime=0)).decode()
    (home / "metrics.js").write_text('window.monitorData="' + packed + '";\n')


def build():
    a = read("audit")
    results = read("result")
    delivery = read("delivery")["rows"]
    c = read("core")
    entities = agencies(a, c["cpi"], results)
    findings = sorted(
        [{**f, **rate(f, a)} for f in a["findings"]],
        key=lambda r: (-r["priority"], -r["amount"], r["id"]),
    )
    totals, posts = treasury(c)
    towns = json.loads((root / "api/kommuner/index.json").read_bytes())
    for k, t in towns.items():
        series = a["towns"][k]["series"]
        r = series.get("2025", {})
        b = series.get("2024", {})
        t.update(
            exam=r.get("exam"),
            doctor=r.get("doctor"),
            growth=(
                change(b.get("realDay"), r.get("realDay"))
                if r.get("code") == b.get("code")
                else None
            ),
        )
    tests = discover(read("municipal"), read("service"), c["cpi"])
    data = dict(
        towns=towns,
        entities=entities,
        tests=tests,
        labels=labels,
        updated=a["updated"],
        latest=a["latest"],
        months=a["sources"][str(a["latest"])]["months"],
        version=a["version"],
        findings=findings,
        totals=totals,
        posts=posts,
        buyers=procurement(),
        goals=delivery,
    )
    publish(
        data,
        snapshot(c, results, findings, delivery, entities, a),
        datetime.now(timezone.utc),
    )
    print(
        len(tests),
        "pairs,",
        sum(t["repeat"] for t in tests),
        "replicated,",
        len(data["changes"]),
        "changes",
    )


if __name__ == "__main__":
    build()
