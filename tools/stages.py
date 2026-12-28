"""Read parliamentary spring and December decisions. Keep missing stages null."""

import base64, gzip, json, subprocess
from pathlib import Path
import openpyxl
from audit_data import read, root, digest
from budget import parse
from flows import call
from monitor import encode

folder = root / "oversikt/budsjett"
cache = root / ".cache/stages"
base = "https://www.stortinget.no/globalassets/pdf/budsjettsiden/statsbudsjettet-"
inputs = {
    "2025.pdf": (
        base + "2025/bevilgningstatsus-for-statsbudsjettet-2025-per-21.-juni-2025.pdf",
        "a3b6962d7500219d1863f63debe4010b28c8eba8ae8c15b5750f3f990ce0cefc",
    ),
    "2026.pdf": (
        base + "2026/bevilgningsstatus-etter-revidert-nasjonalbudsjett-2026.pdf",
        "15a9137367ab994f43c712f972a1ccae2a19f51dc0dff4838c9d40be74d36769",
    ),
    "2026.xlsx": (
        base + "2026/nysaldert-budsjett-2026.xlsx",
        "2d9df7ba7725c30961b99a39a402e0785488c4517f3772054984d2332f4ffa6c",
    ),
}


def source(file):
    url, expected = inputs[file]
    path = cache / file
    if not path.exists():
        path.write_bytes(call(url))
    if digest(path.read_bytes()) != expected:
        raise ValueError("Changed file, review required: " + file)
    return path


def final_decision():
    sheet = openpyxl.load_workbook(
        source("2026.xlsx"), read_only=True, data_only=True
    ).active
    rows = iter(sheet.values)
    assert next(rows) == (
        "Kapittelnummer",
        "Postnummer",
        "Kapittelnavn",
        "Postnavn",
        "Stikkord",
        "Beløp",
    )
    items = {}
    for ch, p, title, name, _, value in rows:
        code = str(ch * 100 + p)
        assert code not in items and isinstance(value, int)
        items[code] = [title, name, value]
    # The components immediately below post 24 are not separate appropriations.
    for ch, n in [(2445, 4), (2460, 2), (2470, 6), (5440, 5)]:
        parts = [items.pop(str(ch * 100 + p)) for p in range(1, n + 1)]
        assert items[str(ch * 100 + 24)][1].startswith("Driftsresultat")
        assert sum(v for _, _, v in parts) == items[str(ch * 100 + 24)][2]
    assert (
        sum(v * (1 if int(k) < 300000 else -1) for k, (_, _, v) in items.items()) == 0
    )
    return items


def spring(y):
    pdf = source(str(y) + ".pdf")
    raw = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"]).decode()
    chapters = parse(y, spring_text=raw)
    assert sum(len(posts) for _, posts in chapters.values()) > 1500
    return {
        str(100 * ch + p): [name, label, v]
        for ch, (name, posts) in chapters.items()
        for p, (label, v) in posts.items()
    }


def pack(name, data):
    val = base64.b64encode(gzip.compress(encode(data), mtime=0)).decode()
    (folder / (name + ".js")).write_text(
        'window.stageFiles["' + name + '"]="' + val + '";\n'
    )


def build():
    cache.mkdir(exist_ok=True, parents=True)
    folder.mkdir(exist_ok=True, parents=True)
    posts = read("core")["posts"]
    refs = read("refs")
    sources = json.loads((root / "tools/sources.json").read_bytes())
    final = final_decision()
    for year in range(2010, 2028):
        y = str(year)
        mid = spring(year) if y + ".pdf" in inputs else {}
        closing = final if year == 2026 else {}
        codes = (
            {
                k
                for k, r in posts.items()
                if y in r and (r[y].get("b") != None or r[y].get("r") != None)
            }
            | mid.keys()
            | closing.keys()
        )
        rows = {}
        for k in codes:
            r = posts.get(k, {}).get(y, {})
            other = closing.get(k) or mid.get(k) or [None, None, None]
            title = r.get("c") or other[0]
            name = r.get("n") or other[1]
            rows[k] = [
                title,
                name,
                r.get("b"),
                mid.get(k, [None])[-1],
                closing[k][2] if k in closing else r.get("f"),
                r.get("r"),
                r.get("t"),
                r.get("a"),
                r.get("u"),
            ]
        links = dict(
            original=sources[y + ".pdf"],
            spring=inputs[y + ".pdf"][0] if mid else None,
            final=inputs["2026.xlsx"][0] if closing else None,
            account=sources.get("inputs/" + y + ".html"),
        )
        assert links["account"] or year > 2025
        pack(
            y,
            dict(
                rows=rows,
                links=links,
                notes=refs["reports"].get(y, {}),
                proposals=refs["posts"].get(y, {}),
                topics=refs["topics"],
            ),
        )
        print(year, len(rows), len(mid), len(closing))


if __name__ == "__main__":
    build()
