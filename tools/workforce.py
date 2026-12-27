"""Build the 2016–25 workforce panel. Run from the project root (pip install openpyxl)."""

import csv, json, collections, io, zipfile, subprocess, re
from pathlib import Path
from decimal import Decimal
import openpyxl
from pack import write

cache = Path("staffing")
cache.mkdir(exist_ok=True)
years = range(2016, 2026)


def fetch(p, url):
    p = Path(p)
    if not p.exists():
        p.parent.mkdir(exist_ok=True, parents=True)
        tmp = p.with_suffix(".partial")
        subprocess.run(
            ["curl", "--globoff", "-fsSL", "--retry", "3", url, "-o", str(tmp)],
            check=True,
        )
        tmp.replace(p)
    return p


def table(file, num, dims):
    url = f"https://data.ssb.no/api/pxwebapi/v2/tables/{num}/data?lang=no&" + "&".join(
        f"valuecodes[{k}]={v}" for k, v in dims.items()
    )
    return json.loads(fetch(cache / (file + ".json"), url).read_text())


def val(t, **keys):
    idx = 0
    for key, size in zip(t["id"], t["size"]):
        i = t["dimension"][key]["category"]["index"].get(str(keys[key]))
        if i is None:
            return
        idx = idx * size + i
    return t["value"][idx]


F = (500, 501, 502, 503)
M = (510, 511, 512, 513)
O = (505, 506, 515, 516)
C = (670, 671, 672, 673)


def accounts():
    # Cash expenditure by agency and budget item. Use SRS only for other agencies.
    data = {}
    for y in years:
        by_org = data[y] = {}
        for net in (False, True):
            fn = f"statsregnskapet_{'SRS_' if net else ''}aar_{y}.zip"
            path = fetch(
                cache / f"srs{y}.zip" if net else Path("inputs") / fn,
                "https://statsregnskapet.dfo.no/nedlasting/" + fn,
            )
            with zipfile.ZipFile(path) as z, z.open(z.namelist()[0]) as src:
                rows = csv.reader(
                    io.TextIOWrapper(src, encoding="latin1"), delimiter=";"
                )
                header = next(rows)
                org, code = (12, 8) if net else (23, 19)
                assert header[org] == "Virksomhet_id"
                cash = set(k for k, a in by_org.items() if a["accounts"].get(500))
                for r in rows:
                    if r[0] != str(y) or not r[code].isdigit():
                        continue
                    c = int(r[code])
                    k = r[org]
                    if (net and k in cash) or c not in F + M + O + C + (674,):
                        continue
                    if k not in by_org or by_org[k]["net"] != net:
                        by_org[k] = dict(
                            name=r[org + 1],
                            net=net,
                            accounts=collections.Counter(),
                            posts=collections.Counter(),
                        )
                    a = by_org[k]
                    v = int(Decimal(r[-1].replace(",", ".")) * 100)
                    a["accounts"][c] += v
                    if not net and c in F + M + O:
                        a["posts"][int(r[12].strip() or 0)] += v
        print(y, len(by_org), flush=True)
    return data


# Explicit aliases for spelling, reorganisations and ministry changes.
aliases = {
    "974760665": "08.38 16.15",
    "974761319": "08.35 16.16",
    "974763230": "08.16 16.11",
    "974764067": "08.11 16.09",
    "985042667": "10.21",
    "989628011": "10.04",
    "938966397": "09.15",
    "974764814": "10.44",
    "986965610": "05.06",
    "984944411": "08.24",
    "974761270": "60.05",
    "982110777": "60.06",
    "988681954": "02.08 09.17",
    "974778998": "09.05",
    "971513756": "06.05",
    "986174613": "01.06 13.04",
    "984936966": "05.08",
    "999205437": "12.10",
    "985211132": "02.10",
    "914781175": "60.02",
    "974767880": "10.30",
    "988983837": "11.04",
    "974760347": "70.01",
    "886028482": "12.17",
    "971526378": "10.02",
    "971519363": "10.32",
    "919477822": "10.36",
}


def norm(t):
    return re.sub(
        r"[^a-zæøå0-9]",
        "",
        re.sub(r"\(.*?\)| i alt| med underliggende enheter", "", t).lower(),
    )


def agencies():
    path = cache / "work-accounts.json"
    if not path.exists():
        path.write_text(json.dumps(accounts()))
    raw = json.loads(path.read_text())
    dims = dict(StatligEnhet="*", Tid="*", ContentsCode="*")
    ssb = table("full", "12623", dims)
    lead = table("lead", "12827", dims)
    time = table("time", "12624", dict(**dims, ArbeidsTidRen="*"))
    names = ssb["dimension"]["StatligEnhet"]["category"]["label"]
    lk = collections.defaultdict(list)
    for k, n in names.items():
        if k.count(".") == 1:
            lk[norm(n)].append(k)
    orgs = {
        k: r["name"]
        for y in years
        for k, r in raw[str(y)].items()
        if r["accounts"].get("500", 0) > 0
    }
    result = {}
    for y in years:
        used = {}
        for k, r in raw[str(y)].items():
            if k not in orgs:
                continue

            def total(group):
                return sum(r["accounts"].get(str(c), 0) for c in group) / 100

            fixed, temp, ot = map(total, (F, M, O))
            if fixed + temp <= 0:
                continue
            item = result.setdefault(k, dict(name=orgs[k], series={}))
            row = item["series"][y] = dict(
                f=fixed,
                m=temp,
                o=ot,
                net=r["net"],
                posts={p: v / 100 for p, v in r["posts"].items() if v},
            )
            if row["posts"]:
                assert abs(sum(row["posts"].values()) - fixed - temp - ot) < 0.01
            if y >= 2019:
                row.update(c=total(C), v=total([674]))
            if r["name"] != orgs[k]:
                row["name"] = r["name"]
            codes = aliases[k].split() if k in aliases else lk[norm(orgs[k])]

            def field(i, c, t=ssb, **more):
                return val(t, StatligEnhet=i, ContentsCode=c, Tid=y, **more)

            hits = [i for i in codes if field(i, "AvtalteArsverk")]
            if len(hits) != 1:
                continue
            i = hits[0]
            assert i not in used, (i, k, used.get(i), y)
            used[i] = k
            n = field(i, "AvtalteArsverk")
            row.update(
                id=i,
                n=n,
                people=field(i, "Ansatte"),
                leaders=field(i, "Ledere", lead),
                share=field(i, "LedereAndel", lead),
                part=field(i, "AvtalteArsverk", time, ArbeidsTidRen="D"),
            )
            if not 300000 < (fixed + temp) / n < 1500000:
                print("Check", k, y, i, orgs[k], round((fixed + temp) / n))
    return result


institutions = dict(
    zip(
        "918108467 997058925 977027233 974761106 971519363 971567376 974809672 911770709 917641404 971555483 971526378 971564679 970940243 970546200 974789523 971526033 969159570 970422528 874789542 974767880 971035854".split(),
        "0264/1177 0257/1175 6220 1210 0217 0256 0236 0259/1176 0238 0232 1220 1160 1174 1171 1240 1260 1173 1130 1120 1150 1110".split(),
        strict=True,
    )
)


def education(data):
    path = fetch(
        cache / "dbh.csv",
        "https://dbh-data.dataporten-api.no/Tabeller/bulk-csv?rptNr=225",
    )
    cross = {c: k for k, v in institutions.items() for c in v.split("/")}
    totals = collections.defaultdict(collections.Counter)
    with path.open(encoding="utf-8-sig") as file:
        for row in csv.DictReader(file):
            k = cross.get(row["Institusjonskode"])
            y = int(row["Årstall"])
            if k and y in years and y in data[k]["series"]:
                t = totals[k, y]
                kind = row["Ansettelse"]
                assert kind in ("F", "M")
                t[kind] += float(row["Antall årsverk"])
                t["ids" + row["Institusjonskode"]] += 1
    for (k, y), t in totals.items():
        assert len([p for p in t if p.startswith("ids")]) == 1
        data[k]["series"][y]["split"] = [round(t[c], 2) for c in ["F", "M"]]


def police():
    url = "https://www.politiet.no/globalassets/tall-og-fakta/bemanning-ressurser-og-dekningsgrad/bemanning-og-dekningsgrad/bemanning-politiet-pr-31.08.26-politiet.no.xlsx"
    book = openpyxl.load_workbook(
        fetch(cache / "pol.xlsx", url), read_only=True, data_only=True
    )
    series = collections.defaultdict(
        lambda: collections.defaultdict(
            lambda: collections.defaultdict(lambda: [0, 0, 0])
        )
    )
    for group, unit, yr, month, job, f, m, l, *_ in book["Grunnlag"].iter_rows(
        min_row=2, values_only=True
    ):
        if int(yr) not in years:
            continue
        j = ["Polititj.st.", "Påtale.st.", "Sivile Stil."].index(job) * 3
        for key in ["Hele politiet", unit] + (
            ["Alle politidistrikter"] if group == "1 Distrikt" else []
        ):
            t = series[key][yr][month]
            if len(t) == 3:
                t.extend([0] * 6)
            for i, x in enumerate((f, m, l)):
                t[j + i] += x or 0
    out = {}
    for key, rows in series.items():
        out[key] = {
            y: [round(sum(col) / 12, 3) for col in zip(*series[key][y].values())]
            for y in rows
            if len(rows[y]) == 12
        }
    dec = series["Hele politiet"]["2025"]["2025-12"]
    assert round(sum(dec) - 2 * sum(dec[2::3])) == 18895
    return out


if __name__ == "__main__":
    data = agencies()
    education(data)
    p = table("population", "07459", dict(Region="0", Tid="*", ContentsCode="*"))

    def pop(y):
        return val(p, Region="0", ContentsCode="Personer1", Tid=y)

    obj = dict(
        org=data, police=police(), pop={y: (pop(y) + pop(y + 1)) / 2 for y in years}
    )
    write("staffData", obj)
