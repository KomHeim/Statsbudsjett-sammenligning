"""Produce a versioned cross-source review for Pages."""

import base64, gzip, json, sys, subprocess, re, hashlib
from collections import defaultdict, Counter
from statistics import median
from concurrent.futures import ThreadPoolExecutor
from bs4 import BeautifulSoup
from audit_data import read, root
from audit_stats import test, adjust, questions, expense
from nordic import cell
from history import pack

home = root / "oversikt"
cache = root / ".cache/checks"
cache.mkdir(parents=True, exist_ok=True)
refresh = "--refresh" in sys.argv
records = {}


def fetch(name, url):
    path = cache / name
    if refresh or not path.exists():
        raw = subprocess.check_output(
            ["curl", "-fsSL", "--compressed", "--max-time", "150", "--retry", "2", url]
        )
        if not raw or (name.endswith(".pdf") and not raw.startswith(b"%PDF")):
            raise ValueError(name)
        path.write_bytes(raw)
    records[name] = [url, hashlib.sha256(path.read_bytes()).hexdigest()]
    return path


def history(source):
    raw = "".join(
        p.read_text().split('"')[3]
        for p in sorted((home / "historikk").glob(source + "[0-9].js"))
    )
    return json.loads(gzip.decompress(base64.b64decode(raw)))


def documents():
    topics = {
        "Ventetid": "ventetid|ventetidene",
        "Saksbehandling": "saksbehandlingstid|sakshandsamingstid",
        "Restanser": "restans",
        "Kvalitet": "feilprosent|feilandel|omgjøring|klageandel",
        "Gevinster": "gevinstrealis|innsparing|effektiviseringsgevinst",
        "Bemanning": "årsverk|bemanning",
        "Konsulenter": "konsulent",
    }

    def extract(item):
        key, url = item
        path = fetch(key + ".pdf", url)
        pages = (
            subprocess.check_output(["pdftotext", "-q", str(path), "-"], timeout=90)
            .decode()
            .split("\f")
        )
        if len(pages) < 3:
            raise ValueError(key)
        hits = defaultdict(list)
        for i, s in enumerate(pages, 1):
            s = " ".join(s.replace("-\n", "").split()).lower()
            for topic, expr in topics.items():
                if re.search(expr, s):
                    hits[topic].append(i)
        return key, dict(url=url, hits=hits)

    with ThreadPoolExecutor(3) as pool:
        docs = dict(
            pool.map(
                extract,
                json.loads((root / "tools/check_sources.json").read_text()).items(),
            )
        )
    rows = []
    for k in sorted({i.split("-")[0] for i in docs}):
        for topic in topics:
            a, b = [docs[k + "-" + t] for t in ["goal", "report"]]
            x, y = [d["hits"][topic] for d in (a, b)]
            if x or y:
                rows.append([k, topic, a["url"], x, b["url"], y])
    return rows


def waits():
    old = "https://www.regjeringen.no/contentassets/a0340b65b5bf46aea7ba280a0c3f4059/no/pdfs/prp202520260001hoddddpdfs.pdf"
    new = "https://www.regjeringen.no/no/dokumenter/prop.-1-s-20262027/id3175316/?ch=3"
    text = subprocess.check_output(
        [
            "pdftotext",
            "-layout",
            "-f",
            "325",
            "-l",
            "325",
            str(fetch("prior.pdf", old)),
            "-",
        ]
    ).decode()
    assert "Tabell 5.1 Gjennomsnittlige ventetider" in text
    nums = [
        int(v)
        for v in re.search(r"spesialisthelsetjenesten +((?:\d+ +){9}\d+)", text)[
            1
        ].split()
    ]
    soup = BeautifulSoup(fetch("health", new).read_bytes(), "html.parser")
    t = next(
        p.get_text()
        for p in soup.select("p")
        if "Ventetidene nasjonalt var" in p.get_text()
    )
    values = list(map(int, re.findall(r"\b\d{2}\b", t.split("Helse Sør")[0])))
    assert len(values) == 8
    return dict(
        prior=nums, goals=values[:4], actual=values[4:], old=old + "#page=325", new=new
    )


def nordic():
    frames = []
    for t, q in [
        ("hlth_co_disch2", "age=TOTAL&sex=T&icd10=A-T_Z"),
        ("hlth_rs_bds1", "facility=HBEDT&hlthcare=TOTAL"),
    ]:
        url = f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{t}?lang=en&geo=NO&geo=FI&geo=DK&geo=SE&sinceTimePeriod=2010&unit=P_HTHAB&{q}"
        frames.append(json.loads(fetch(t + ".json", url).read_bytes()))
    costs = json.loads((root / "api/norden.json").read_bytes())["series"]
    rows = []
    for y in range(2010, 2022):
        for k in ["NO", "DK", "SE", "FI"]:
            (a, b), (c, d) = [cell(frame, geo=k, time=y) for frame in frames]
            if a and c:
                rows.append(
                    [
                        y,
                        k,
                        a,
                        c,
                        round(a / c, 2),
                        costs[str(y)][k]["areas"]["GF07"]["pps"],
                        b,
                        d,
                    ]
                )
    return rows


def growth(x, y):
    return round(100 * (y / x - 1), 3) if x and x > 0 and y is not None else None


def rank(data):
    for rows in data.values():
        vals = [r[5] for r in rows if r[5] != None]
        if len(vals) < 30:
            continue
        mid = median(vals)
        mad = median(abs(x - mid) for x in vals)
        if mad:
            for row in rows:
                if row[5] != None:
                    row[6] = round(0.67449 * (row[5] - mid) / mad, 2)


def municipal(ssb):
    groups = defaultdict(list)
    for k, series in ssb["rows"].items():
        for y, b in series.items():
            a = series.get(str(int(y) - 1))
            if not a:
                continue
            for m, group in [("12292_37", "253"), ("12292_9", "254")]:
                if y == "2019" or (group == "254" and y == "2024"):
                    continue
                costs = ssb["costs"][k]
                x, z = costs[str(int(y) - 1)].get(group), costs[y].get(group)
                if min(x or 0, z or 0, a.get(m) or 0, b.get(m) or 0) <= 0:
                    continue
                groups[y, m].append(
                    [k, x, z, a[m], b[m], growth(x / a[m], z / b[m]), None]
                )
    rank(groups)
    return {y + "-" + m: rows for (y, m), rows in groups.items()}


def state(entities):
    result = read("result")
    output = defaultdict(list)
    for k, e in entities.items():
        series = e["years"]
        for y, b in series.items():
            a = series.get(str(int(y) - 1))
            if (
                not a
                or a["basis"] != b["basis"]
                or not (
                    a["complete"]
                    and b["complete"]
                    and (a["real"] or 0) > 0
                    and (b["real"] or 0) > 0
                )
            ):
                continue
            g = growth(a["real"], b["real"])

            def lead(r):
                return (
                    round(100 * r["leaders"] / r["n"], 2)
                    if r.get("n") and r.get("leaders") != None
                    else None
                )

            output[y].append(
                [k, a["real"], b["real"], lead(a), lead(b), g, None, b.get("share")]
            )
    rank(output)
    perf = []
    for k, x, z, *_ in output["2025"]:
        for m in result[k]["metrics"]:
            u, v = [m["values"].get(y) for y in ["2024", "2025"]]
            if u == None or v == None:
                continue
            perf.append([k, x, z, m["name"], u, v, m["unit"], m["kind"], m["src"]])
    for source in ["dbh", "sf", "st"]:
        h = history(source)
        for year, items in output.items():
            if year == "2025":
                continue
            for k, x, z, *_ in items:
                series = h["rows"].get(k, {})
                for field, v in series.get(year, {}).items():
                    u = series.get(str(int(year) - 1), {}).get(field)
                    if u is None:
                        continue
                    name, unit, url, *_ = h["fields"][field]
                    perf.append(
                        [
                            k,
                            x,
                            z,
                            name,
                            u,
                            v,
                            unit,
                            source,
                            url.replace("year=2025", "year=" + year),
                            year,
                        ]
                    )
    return output, perf


def peers(a):
    rows = []
    for k, t in a["towns"].items():
        p = root / f"api/kommuner/{k}/2025.json"
        d = json.loads(p.read_bytes())
        r = t["series"].get("2025")
        if not r:
            continue
        model = d["model"]
        # Sensitivity: require a sustained difference against the same peers.
        history = []
        for y in ["2023", "2024", "2025"]:
            v = t["series"].get(y)

            def amount(j):
                return a["towns"][j]["series"].get(y, {}).get("realDay")

            pool = [amount(j) for j in d["peers"] if amount(j)]
            history.append(
                round(v["realDay"] - median(pool), 2) if v and len(pool) >= 8 else None
            )
        rows.append(
            [
                k,
                r["realDay"],
                model.get("gap"),
                model.get("ratio"),
                model.get("high"),
                model.get("weights", {}),
                history,
                len(d["peers"]),
            ]
        )
    return rows


def hypotheses(ssb, towns):
    rows = []
    for f, m, label, area in questions:
        for driver in ["Drift", "Lønn"]:
            samples = []
            for start in [2020, 2023]:
                sample = []
                for k, t in towns.items():
                    pair = []
                    for year in [str(start), str(start + 2)]:
                        r = t["series"].get(year)
                        val = ssb["rows"][k].get(year, {}).get(m)
                        if not r or val == None or not r["pop"]:
                            break
                        cost = expense(r, f, driver == "Lønn")
                        if not cost or cost <= 0:
                            break
                        pair.append((cost / r["pop"], val, r["pop"]))
                    if len(pair) == 2 and not any(
                        start < b <= start + 2 for b in ssb["fields"][m][6]
                    ):
                        a, b = pair
                        sample.append([growth(a[0], b[0]), b[1] - a[1], a[2]])
                samples.append(test(sample, 3100 + len(rows) * 2 + start))
            if all(samples):
                rows.append([label, area, driver, *samples])
    for i in [3, 4]:
        for r, q in zip(rows, adjust([r[i]["p"] for r in rows])):
            r[i]["q"] = round(q, 5)
    return rows


def purchases(entities):
    flow = read("flow")
    groups = defaultdict(list)
    for r in flow["rows"]:
        if r["kind"] == "ted" and not r.get("forward") and (r["value"] or 0) > 0:
            groups[r["buyer"], r["date"][:4]].append(r)
    out = []
    for (k, y), items in sorted(groups.items()):
        if len(items) < 3:
            continue
        totals = Counter()
        for r in items:
            totals[r["recipient"]] += r["value"]
        top, amt = totals.most_common(1)[0]
        size = sum(totals.values())
        hhi = round(10000 * sum((n / size) ** 2 for n in totals.values()))
        name = next(r["name"] for r in items if r["recipient"] == top)
        prev = {r["recipient"] for r in groups.get((k, str(int(y) - 1)), [])}
        share = (
            entities.get(k, {}).get("years", {}).get(y, {}).get("share")
            if y != "2026"
            else None
        )
        out.append(
            [
                k,
                y,
                items[0]["source"],
                len(items),
                size,
                hhi,
                name,
                round(100 * amt / size, 2),
                top in prev if prev else None,
                share,
                [[r["id"], r["name"], r["title"], r["value"]] for r in items],
            ]
        )
    return out


def build():
    ssb = history("ssb")
    entities = json.loads(
        gzip.decompress(
            base64.b64decode((home / "metrics.js").read_text().split('"')[1])
        )
    )["entities"]
    agencies, perf = state(entities)
    towns = read("municipal")
    cpi = read("core")["cpi"]
    details = {}
    for k, town in towns.items():
        details[k] = {}
        for year, r in town["series"].items():
            m = ssb["rows"][k][year]
            details[k][year] = [
                r.get("pop"),
                r.get("older"),
                r.get("staff"),
                (
                    round(r["agency"] * 100 / cpi[int(year) - 2010])
                    if r.get("agency") is not None
                    else None
                ),
                m.get("12293_2"),
                m.get("12209_11"),
                m.get("12292_24"),
                m.get("12292_13"),
            ]
    data = dict(
        context=details,
        local=municipal(ssb),
        state=agencies,
        perf=perf,
        peers=peers(read("audit")),
        docs=documents(),
        waits=waits(),
        contracts=purchases(entities),
        tests=hypotheses(ssb, towns),
        nordic=nordic(),
        scenario=json.loads((root / "api/scenario.json").read_bytes()),
        sources=dict(sorted(records.items())),
    )
    print({k: len(v) for k, v in data.items()})
    blob = pack(data)
    print(len(blob))
    (home / "checks-data.js").write_text('window.checkData="' + blob + '";\n')


if __name__ == "__main__":
    build()
