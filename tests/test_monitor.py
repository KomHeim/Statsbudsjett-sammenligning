"""Reconcile the published dataset and check revision/replication semantics."""

import base64, gzip, json, sys, tempfile
from pathlib import Path
from datetime import datetime, timedelta, timezone
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "tools"))
import monitor as m

data = json.loads(
    gzip.decompress(base64.b64decode((m.home / "metrics.js").read_text().split('"')[1]))
)
layer = json.loads(
    (m.home / "kart.js").read_text().split("window.mapLayer=")[1].rstrip(";\n")
)
assert data["towns"].keys() == layer["paths"].keys() and len(data["towns"]) == 357
assert all(v.startswith("M") and v.endswith("Z") for v in layer["paths"].values())
assert abs(data["towns"]["1506"]["day"] - 4970.46) < 0.01
audit = m.read("audit")
assert data["version"] == audit["version"]
c = m.read("core")
assert data["totals"] == m.treasury(c)[0]
assert data["totals"]["2025"]["r"] == 2073070087000
assert len(data["findings"]) == len(audit["findings"])
for f in data["findings"]:
    for k, v in m.rate(f, audit).items():
        assert v == f[k] and (v is None or 0 <= v <= 100)
    assert (f["signal"] is None) == ("z" not in f)
    assert f["id"] in data["seen"]
for k, e in data["entities"].items():
    d = e["drivers"]
    if d:
        a, b = [e["years"][y] for y in ("2024", "2025")]
        assert (
            abs(sum(v for field, v in d.items() if field != "diff") - d["diff"]) < 0.01
        )
        assert abs(d["diff"] - b["nominal"] + a["nominal"]) < 0.01
        assert abs(d["fte"] + d["rate"] - b["pay"] + a["pay"] * 100 / 97.1) < 0.01
        assert m.decompose(a, {**b, "n": None}, 1) is None
        assert m.decompose(a, {**b, "basis": "srs"}, 1) is None
assert data["entities"]["889640782"]["drivers"]
for b in data["buyers"].values():
    assert b["n"] >= 5 and b["total"] > 0 and 0 < b["hhi"] <= 10000
    assert abs(100 * b["links"][0][1] / b["total"] - b["share"]) <= 0.00501
    assert sum(v for name, v in b["links"]) <= b["total"] + 0.01
tests = data["tests"]
assert len(tests) == len(set((h["field"], h["metric"], h["x"]) for h in tests)) == 42
for phase in ["early", "late"]:
    expected = m.adjust([(h[phase] or {}).get("p", 1) for h in tests])
    for h, q in zip(tests, expected):
        x = h[phase]
        if x:
            assert abs(x["q"] - q) < 1e-10 and x["p"] <= q <= 1
            assert x["n"] == h[phase + "N"] >= 60 and -1 <= x["rho"] <= 1
        a, b = h["early"], h["late"]
        assert h["repeat"] == bool(
            a and b and a["q"] <= 0.05 and b["q"] <= 0.05 and a["rho"] * b["rho"] > 0
        )
state = json.loads(gzip.decompress((m.home / "grunnlag.json.gz").read_bytes()))
assert state == m.snapshot(
    c, m.read("result"), data["findings"], data["goals"], data["entities"], audit
)
assert len(state["Indikator"]) == sum(
    len(e["metrics"]) for e in data["entities"].values()
)
assert len(state["Mål"]) == len(data["goals"])
assert len(state["Observasjon"]) == len(data["findings"])
assert not m.compare(state, state)
assert not m.compare(None, state)
assert (
    ElementTree.parse(m.home / "feed.xml")
    .findtext("channel/item/title")
    .endswith(data["history"][0]["id"])
)
report = json.loads((m.reports / (data["history"][0]["id"] + ".json")).read_bytes())
assert report["findings"] == data["findings"] and report["tests"] == tests
with tempfile.TemporaryDirectory() as tmp:
    m.home = m.reports = Path(tmp)
    start = datetime(2026, 12, 28, tzinfo=timezone.utc)
    m.publish(data, state, start)
    m.publish(data, state, start + timedelta(days=1))
    assert len(data["history"]) == 1
    sample = {"Observasjon": {"a": ["a"], "b": ["b"]}}
    modified = {"Observasjon": {"c": ["c"], "b": ["x"]}}
    assert {r["status"] for r in m.compare(sample, modified)} == {
        "ny",
        "endret",
        "utgått",
    }
    state["Post"].pop(next(iter(state["Post"])))
    m.publish(data, state, start + timedelta(days=2))
    assert len(data["changes"]) == 1 and data["changes"][0]["status"] == "utgått"
    m.publish(data, state, start + timedelta(days=7))
    assert len(data["history"]) == 3 and not data["changes"]
    assert len(ElementTree.parse(m.home / "feed.xml").findall("channel/item")) == 3
print("Reconciliation, coverage, FDR, historical records, map and RSS OK")
