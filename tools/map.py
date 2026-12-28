"""Build the offline municipal layer from the 2024 Kartverket derivative."""

import json, hashlib, math
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform

root = Path(__file__).resolve().parents[1]
src = (root / ".cache/geo").read_bytes()
assert (
    hashlib.sha256(src).hexdigest()
    == "20cb3b1216f0af2f4ff429fc0c1a147fdc672e03d2e34dde5cd666c52adbf84d"
)
project = Transformer.from_crs(4326, 25833, always_xy=True).transform
towns = {
    f["properties"]["kommunenummer"]: transform(project, shape(f["geometry"]))
    for f in json.loads(src)["features"]
}
assert towns.keys() == json.loads((root / "api/kommuner/index.json").read_text()).keys()
west = min(poly.bounds[0] for poly in towns.values())
top = max(poly.bounds[3] for poly in towns.values())


def points(p):
    coords = [(round((x - west) / 250), round((top - y) / 250)) for x, y in p.coords]
    return "M" + " ".join(f"{x},{y}" for x, y in coords[:-1]) + "Z"


def path(poly):
    g = poly.simplify(330)
    parts = list(g.geoms) if g.geom_type == "MultiPolygon" else [g]
    return "".join(
        points(p.exterior) + "".join(points(h) for h in p.interiors)
        for p in parts
        if len(parts) == 1 or p.area >= 300000 or p == max(parts, key=lambda a: a.area)
    )


out = dict(
    width=math.ceil((max(p.bounds[2] for p in towns.values()) - west) / 250),
    height=math.ceil((top - min(p.bounds[1] for p in towns.values())) / 250),
    paths={k: path(v) for k, v in towns.items()},
)
(root / "oversikt/kart.js").write_text(
    "// Kartverket via robhop/fylker-og-kommuner, CC BY 4.0. Projected and simplified. See OVERSIKT.md.\nwindow.mapLayer="
    + json.dumps(out, separators=(",", ":"))
    + ";\n"
)
