"""Cross-check service classifications and all annual parliamentary tables."""

import sys, gzip, json, base64
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "tools"))
from audit_data import read
from review import assess, result
from pack import core
from stages import inputs

folder = root / "oversikt"
profiles = json.loads(
    (folder / "review-data.js").read_text().split("=", 1)[1].rstrip(";\n")
)
results = read("result")
audit = read("audit")
assert results.keys() == profiles.keys() == audit["entities"].keys()
verified = set()
for org, profile in profiles.items():
    metrics = results[org]["metrics"]
    assert assess(metrics) == profile["normal"]
    assert assess(metrics, True) == profile["strict"]
    assert profile["normal"]["n"] == sum(
        profile["normal"][k] for k in ("better", "stable", "worse")
    )
    assert profile["normal"]["worse"] >= profile["strict"]["worse"]
    sources = dict(profile["sources"])
    for link in profile["links"]:
        base, anchor = link["url"].split("#")
        assert base in sources and base.startswith("https://") and anchor
        assert len(sources[base]) == 64
        if link.get("summary"):
            verified.add(org)
        if link.get("extract"):
            assert len(link["extract"].split()) <= 22
assert {"889640782", "974761076", "974761335", "987879696", "988681954"} <= verified
assert profiles["889640782"]["normal"]["group"] == "mixed"
assert profiles["988681954"]["normal"]["group"] == "all"
assert profiles["987879696"]["strict"]["group"] == "some"
assert (
    result(dict(kind="quality", values={"2024": 15, "2025": 14.5}, unit="%"))
    == "stable"
)
assert result(dict(kind="time", values={"2025": 3}, unit="dager")) == "missing"
assert result(dict(kind="time", values={"2024": 0, "2025": 3}, unit="dager")) == "worse"
assert result(dict(kind="volume", values={})) == "excluded"
assert assess([])["group"] == "missing"
inc = [p for k, p in profiles.items() if (audit["entities"][k].get("growth") or 0) > 0]
print(len(inc), Counter(p["normal"]["group"] for p in inc))
posts = read("core")["posts"]


def sum_side(rows, col, expense=True):
    values = [
        r[col]
        for k, r in rows.items()
        if (int(k) < 300000) == expense and r[col] != None
    ]
    return sum(values) if values else None


for year in range(2010, 2028):
    y = str(year)
    packed = (folder / "budsjett" / (y + ".js")).read_text()
    assert packed.startswith('window.stageFiles["' + y + '"]="')
    data = json.loads(gzip.decompress(base64.b64decode(packed.split('"')[-2])))
    rows = data["rows"]
    assert all(len(r) == 9 and r[0] for r in rows.values())
    assert sum_side(rows, 2) == sum_side(rows, 2, False)
    assert bool(data["links"]["account"]) == (year <= 2025)
    assert (sum_side(rows, 5) != None) == (year <= 2025)
    assert (sum_side(rows, 4) != None) == (year <= 2026)
    assert (sum_side(rows, 3) != None) == (year in (2025, 2026))
    for k, history in posts.items():
        row = history.get(y, {})
        if row.get("b") is not None:
            assert row["b"] == rows[k][2]
        if row.get("r") is not None:
            assert rows[k][4:] == [row[field] for field in ("f", "r", "t", "a", "u")]
    if year in (2025, 2026):
        assert data["links"]["spring"] == inputs[y + ".pdf"][0]
        assert (sum_side(rows, 3), sum_side(rows, 3, False)) == {
            2025: (3085922081000, 3111346283000),
            2026: (2972834432000, 3030474345000),
        }[year]
    if year == 2025:
        assert rows["60501"][2:6] == [
            15061160000,
            15064015000,
            15391705000,
            15194069000,
        ]
        assert (
            sum(r[5] or 0 for k, r in rows.items() if int(k) < 300000 and core(int(k)))
            == 2073070087000
        )
    if year == 2026:
        assert data["links"]["final"] == inputs["2026.xlsx"][0]
        assert sum_side(rows, 4) == sum_side(rows, 4, False) == 3263381962000
        assert (
            rows["544024"][4] == 293800000000
            and rows.get("544001", [None] * 5)[4] is None
        )
print("18 years verified. Review and document checks passed.")
