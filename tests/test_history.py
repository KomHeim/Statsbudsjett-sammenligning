"""Check static source data without requiring external services in CI."""
import base64, gzip, hashlib, json, math, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from history import cells, output, read

catalog = json.loads((output / "catalog.js").read_text().split("=", 1)[1].strip(";\n"))
sources = json.loads((output / "sources.json").read_text())["inputs"]
assert all(x["url"].startswith("https://") and len(x["sha256"]) == 64 for x in sources.values())
assert len([x for x in sources.values() if "query" in x]) >= 5
assert set(catalog) == {"kpr","ssb","npr","dbh","sf","st"}
towns = read("municipal")
for key, minimum in zip(["kpr","ssb","npr","dbh","sf","st"],[23,56,38,5,2,2]):
    meta = catalog[key]
    payload = "".join((output / (part + ".js")).read_text().split('"')[3] for part in meta["parts"])
    assert hashlib.sha256(payload.encode()).hexdigest()[:16] == meta["version"]
    d = json.loads(gzip.decompress(base64.b64decode(payload)))
    rows = d["rows"]
    assert rows.keys() == d["names"].keys()
    assert len(d["fields"]) >= minimum and meta["preferred"] in d["fields"]
    assert sum(len(r) for m in rows.values() for r in m.values()) == meta["observations"]
    assert all(f in d["fields"] and math.isfinite(v) for m in rows.values() for r in m.values() for f,v in r.items())
    if key in ("kpr","ssb"):
        assert rows.keys() == towns.keys()
        assert all(m.keys() <= towns[k]["series"].keys() for k,m in rows.items())
    if key == "kpr":
        assert rows["1506"]["2025"]["Tj_15"] == 1138
        assert rows["1506"]["2020"]["Tj_21"] == 377
        assert d["costs"]["1506"]["2025"]["FGK9"] == 1517761000
    if key == "ssb":
        assert rows["1506"]["2025"]["12209_11"] == 0.45
    if key == "npr":
        assert rows["9000"]["2025"]["517_1_ANT_PAS"] == 2190380
    if key == "sf":
        assert len(rows)==10 and len(rows["974764067"]["2019"]) == 2
    if key == "st":
        assert len(rows)==17 and "2010" in rows["972417807"]
    if key == "dbh":
        assert len(rows)==21 and "2011" in rows["971555483"]
    print(key,meta["observations"])
assert list(cells(dict(id=["x"],size=[5],dimension={"x":{"category":{"index":list("abcde")}}},value=[":",None,"k",0,"t"]))) == [({"x":"d"},0)]
