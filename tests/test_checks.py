"""Reconcile the investigation tables independently of the browser."""

import base64, gzip, json, statistics, math
from pathlib import Path

root = Path(__file__).resolve().parents[1]
d = json.loads(
    gzip.decompress(
        base64.b64decode((root / "oversikt/checks-data.js").read_text().split('"')[1])
    )
)
assert set(d["context"]) == set(
    json.loads((root / "api/kommuner/index.json").read_bytes())
)
assert all(
    len(sha) == 64 and url.startswith("https://") for url, sha in d["sources"].values()
)
assert "2024-12292_9" not in d["local"]
assert not any(key.startswith("2019") for key in d["local"])
for key, rows in d["local"].items():
    assert len({r[0] for r in rows}) == len(rows) > 250
    mid = statistics.median(r[5] for r in rows)
    mad = statistics.median(abs(r[5] - mid) for r in rows)
    for k, x, y, a, b, g, z in rows:
        assert abs(g - 100 * (y * a / (x * b) - 1)) <= 0.00051
        assert abs(z - 0.67449 * (g - mid) / mad) <= 0.0051
        assert str(int(key[:4]) - 1) in d["context"][k]
for year, rows in d["state"].items():
    assert all(abs(g - 100 * (y / x - 1)) < 0.00051 for k, x, y, _, _, g, *_ in rows)
assert len(d["perf"]) > 500
for k, v, g, r, h, w, hist, n in d["peers"]:
    if r is not None:
        assert 0 < r <= h <= 1 and n >= 8 and abs(sum(w.values()) - 1) < 0.00001
        assert g >= 0 and len(hist) == 3
        assert (
            json.loads((root / "api/kommuner" / k / "2025.json").read_text())["model"][
                "gap"
            ]
            == g
        )
assert len(set(r[0] for r in d["docs"])) == 6
for k, topic, a, x, b, y in d["docs"]:
    assert x or y
    assert all(page > 0 for page in x + y)
    assert (
        a == d["sources"][k + "-goal.pdf"][0]
        and b == d["sources"][k + "-report.pdf"][0]
    )
assert d["waits"]["actual"] == [68, 46, 41, 26] and d["waits"]["goals"] == [
    61,
    44,
    45,
    33,
]
assert d["waits"]["prior"][-2:] == [73, 75]
for k, y, name, n, total, hhi, top, part, repeat, share, items in d["contracts"]:
    assert len(items) == n >= 3 and 0 < hhi <= 10000 and 0 < part <= 100
    assert math.isclose(sum(row[-1] for row in items), total)
assert len(d["tests"]) == 12
for *_, a, b in d["tests"]:
    for sample in [a, b]:
        assert sample["n"] >= 60 and sample["p"] <= sample["q"] + 0.00001 <= 1.00001
        assert -1 <= sample["rho"] <= 1 and sample["ci"][0] <= sample["ci"][1]
assert set(row[1] for row in d["nordic"]) == {"DK", "NO", "FI", "SE"}
for year, k, x, y, v, *_ in d["nordic"]:
    assert abs(x / y - v) <= 0.00501
    assert any(r[:2] == [year, "NO"] for r in d["nordic"])
assert d["scenario"] == json.loads((root / "api/scenario.json").read_bytes())
rows = d["local"]["2025-12292_37"]
print(
    "2025",
    len(rows),
    sum(r[6] >= 3.5 for r in rows),
    sum(r[2] > r[1] and r[4] < r[3] for r in rows),
)
print("Checks 20–28 OK")
