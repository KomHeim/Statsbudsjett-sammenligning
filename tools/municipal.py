# Run from a working directory for the raw downloads. Requires openpyxl and curl.
import subprocess, json, pathlib, concurrent.futures
import openpyxl
from pack import write


def request(key):
    n, dims = key
    fn = pathlib.Path(n + ".data")
    if fn.exists():
        return
    src = n.split("_")[0]
    u = f"https://data.ssb.no/api/pxwebapi/v2/tables/{src}/data?lang=no&" + "&".join(
        f"valuecodes[{d}]={v}"
        for d, v in dict(
            KOKkommuneregion0000="*", Tid="*", ContentsCode="*", **dims
        ).items()
    )
    tmp = fn.with_suffix(".tmp")
    subprocess.run(
        ["curl", "--globoff", "-fsSL", "--retry", "2", u, "-o", str(tmp)], check=True
    )
    try:
        print(n, json.load(tmp.open())["size"], flush=True)
        tmp.rename(fn)
    except Exception:
        raise ValueError(f"Could not read SSB {src}")


queries = {
    "11805": dict(KOKalder0000="F000-120,F080-120"),
    "12209": {},
    "12362": dict(KOKfunksjon0000="FGK9", KOKart0000="AGD10,AGD2,AG16"),
}
for j, f in enumerate(["FGK9,232,233,234", "241,253,254,256", "257,258,261"]):
    queries["12367_" + str(j)] = dict(
        KOKregnskapsomfa0000="A", KOKfunksjon0000=f, KOKart0000="AGD10,AGD2,AG16,A370"
    )

queries["12367_3"] = dict(
    KOKregnskapsomfa0000="A", KOKfunksjon0000="255", KOKart0000="AGD10,AG16"
)
sectors = [
    "FGK7",
    "FGK8b",
    "FGK13",
    "FGK12",
    "FGK1b",
    "FGK2",
    "FGK3",
    "FGK4",
    "FGK5",
    "FGK14",
    "FGK15",
    "FGK16",
    "FGK17",
]
for i in [0, 6, 12]:
    queries["12362_" + str(i)] = dict(
        KOKfunksjon0000=",".join(sectors[i : i + 6]), KOKart0000="AGD10,AGD2,AG16"
    )
queries["14534"] = dict(KOKstillingkode0000="TOT,POB", KOKutdanningoms0000="TOT,01")
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    list(pool.map(request, queries.items()))


def fetch(fn, url):
    if not pathlib.Path(fn).exists():
        subprocess.run(
            ["curl", "-fsSL", "--retry", "2", url, "-o", fn + ".part"], check=True
        )
        pathlib.Path(fn + ".part").replace(fn)


fetch(
    "changes",
    "https://data.ssb.no/api/klass/v1/classifications/131/changes.json?from=2015-01-01&to=2026-01-01",
)
fetch(
    "ks.xlsx",
    "https://www.ks.no/contentassets/61579394cd9b4389b16d40f600093635/heltid_per_komm_4_hpo_14_25.xlsx",
)
for y, vis in [(23, 19440075), (24, 25217103), (25, 30223817)]:
    fetch(f"vik{y}", f"https://public.flourish.studio/visualisation/{vis}/embed")
from collections import defaultdict, Counter


def getsource(n):
    s = open("vik" + n).read()
    ds = json.JSONDecoder().raw_decode(s.split("_Flourish_data = ")[1])[0]
    return ds.get("regions") or ds["choropleth"]


d = json.load(open("11805.data"))
m = d["dimension"]["KOKkommuneregion0000"]["category"]
current = {
    k: m["label"][k]
    for k, i in m["index"].items()
    if d["value"][11 * i + 10] and k.isdigit() and k != "2111"
}
changes = json.load(open("changes"))["codeChanges"]
back = defaultdict(set)
forward = defaultdict(set)
for c in changes:
    y = int(c["changeOccurred"][:4])
    back[y, c["newCode"]].add(c["oldCode"])
    forward[y, c["oldCode"]].add(c["newCode"])


def sequence(code):
    years = {}
    for y in range(2025, 2014, -1):
        if not d["value"][m["index"][code] * 11 + y - 2015]:
            break
        years[y] = code
        s = back[y, code]
        if s:
            if len(s) != 1:
                break
            code = next(iter(s))
            if len(forward[y, code]) != 1:
                break
    return years


ids = {k: sequence(k) for k in current}

assert len(ids) == 357
# The 2024 survey uses older codes even though Ålesund and Haram report separately.
cross = {code: k for k, years in ids.items() for code in years.values()}
agency = {}
disputed = {}
for y in (2023, 2024, 2025):
    for r in getsource(str(y - 2000)):
        info = r["metadata"]
        code = str(info[1] if y == 2023 else r["id"]).zfill(4)
        if y == 2023 and code == "1507":
            continue
        k = "1508" if y == 2024 and code == "1507" else cross[code]
        assert y in ids[k] and (k, y) not in agency
        val = info[2 if y == 2025 else -1]
        # The publishers use a dash for reported zero and a blank for no response.
        if val in ("", "Ikke oppgitt", None):
            amount = None
        elif val == "-":
            amount = 0
        else:
            amount = int("".join(str(val).split()).removesuffix(",00"))
        agency[k, y] = amount
        if y == 2025 and amount is not None and agency[k, 2024] is not None:
            reported = "".join(str(info[3]).split())
            if reported:
                change = 0 if reported == "-" else int(reported)
                if abs(amount - change - agency[k, 2024]) > 10:
                    disputed[k] = agency[k, 2024]
                    agency[k, 2024] = None
assert set(disputed) == {"1133", "3114", "3419", "4016"}
assert sum(amt == 0 for (k, y), amt in agency.items() if y == 2025) == 116
assert sum(amt == 0 for (k, y), amt in agency.items() if y == 2024) == 83
ks = {}
for ws in openpyxl.load_workbook("ks.xlsx", data_only=True, read_only=True):
    y = int(ws.title)
    for r in ws.iter_rows(min_row=5, values_only=True):
        code = str(r[0]).zfill(4)
        if not code.isdigit():
            continue
        full, size, fte = [v if isinstance(v, (float, int)) else None for v in r[2:5]]
        assert full is None or 0 <= full <= 1
        ks[code, y] = [
            fte,
            round(100 * full, 2) if full != None else None,
            round(100 * size, 2) if size != None else None,
        ]

tables = {fn: json.load(open(fn + ".data")) for fn in queries}


def read(fn, *args):
    t = tables[fn]
    n = 0
    assert len(args) == len(t["id"])
    for key, size, x in zip(t["id"], t["size"], args):
        n = n * size + t["dimension"][key]["category"]["index"][str(x)]
    return t["value"][n]


def account(code, y, func, art):
    source = next(
        name
        for name, v in queries.items()
        if name.startswith("12367_") and func in v["KOKfunksjon0000"].split(",")
    )
    return read(source, code, "A", func, art, "KOSbelop0000", y)


def getrow(k, y, code):
    def indicator(key):
        return read("12209", code, key, y)

    def care(group, degree):
        return read("14534", code, group, degree, "KOSARBAARSVERKST0000", y)

    def cost(f, art="AGD10"):
        return account(code, y, f, art)

    def share(art):
        return read("12362", code, "FGK9", art, "KOSandel3501", y)

    functions = [
        "232",
        "233",
        "234",
        "241",
        "253",
        "256",
        "261",
        "254",
        "257",
        "258",
        "255",
    ]
    row = dict(
        code=code,
        pop=read("11805", "F000-120", code, "KOSpersoner0000", y),
        older=read("11805", "F080-120", code, "KOSpersoner0000", y),
        gross=cost("FGK9"),
        net=cost("FGK9", "AGD2"),
        pay=cost("FGK9", "AG16"),
        private=cost("FGK9", "A370"),
        share=share("AGD2"),
        rate=indicator("KOSaarsverkhelso0000"),
        doctors=indicator("KOSlegeprtitus0000"),
        care=care("TOT", "TOT"),
        patients=care("POB", "TOT"),
        nurses=care("TOT", "01"),
        agency=agency.get((k, y)),
        parts=[cost(f) for f in functions],
        wages=[cost(f, "AG16") for f in functions],
    )
    row["staff"], row["full"], row["size"] = ks.get((code, y), [None] * 3)
    if row["gross"] != None:
        check = read("12362", code, "FGK9", "AGD10", "KOSbelop0000", y)
        assert check == None or row["gross"] == check
        assert sum(v or 0 for v in row["parts"]) == row["gross"]
    row["sectors"] = [
        [
            read("12362_" + str(i // 6 * 6), code, f, art, "KOSbelop0000", y)
            for art in ["AGD10", "AGD2", "AG16"]
        ]
        for i, f in enumerate(sectors)
    ]
    if y == 2024 and k in disputed:
        row["disputed"] = disputed[k]
    return row


out = {
    k: dict(name=current[k], series={y: getrow(k, y, code) for y, code in seq.items()})
    for k, seq in ids.items()
}
for y in [2023, 2024, 2025]:
    print(
        y,
        Counter(
            key
            for v in out.values()
            for key, x in v["series"].get(y, {}).items()
            if x == None
        ),
    )
write("municipalData", out)
