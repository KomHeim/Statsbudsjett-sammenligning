"""Oppdater skriptene i index.html og lag valgfri frakoblet utgave."""

import re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
idx = root / "index.html"
tags = "\n".join(
    f'<script src="data/{p.name}"></script>'
    for p in sorted((root / "data").glob("*.js"))
)
text = re.sub(
    "<!-- data -->.*?<!-- /data -->",
    "<!-- data -->\n" + tags + "\n<!-- /data -->",
    idx.read_text(),
    flags=re.S,
)
idx.write_text(text)
if len(sys.argv) > 1:
    text = re.sub(
        '<link rel="stylesheet" href="style.css" */?>',
        lambda m: "<style>" + (root / "style.css").read_text() + "</style>",
        text,
    )
    text = re.sub(
        '<script src="([^"]+)"></script>',
        lambda m: "<script>" + (root / m[1]).read_text() + "</script>",
        text,
    )
    Path(sys.argv[1]).write_text(text)
