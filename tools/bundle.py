"""Oppdater skriptene i index.html og lag valgfri frakoblet utgave."""

import re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
idx = root / "index.html"


def tag(p):
    attr = (
        "data-lazy"
        if p.name.startswith(
            ("flowData", "auditData", "patternData", "deliveryData", "evidenceData")
        )
        else "src"
    )
    return f'<script {attr}="data/{p.name}"></script>'


tags = "\n".join(tag(p) for p in sorted((root / "data").glob("*.js")))
text = re.sub(
    "<!-- data -->.*?<!-- /data -->",
    "<!-- data -->\n" + tags + "\n<!-- /data -->",
    idx.read_text(),
    flags=re.S,
)
idx.write_text(text)
if len(sys.argv) > 1:
    text = re.sub('<script id="landing">.*?</script>', "", text, flags=re.S)
    text = re.sub('<script id="loadExplorer">.*?</script>', "", text, flags=re.S)
    text = text.replace('<template id="explorer">', '').replace('</template>', '')
    text = text.replace("<script data-lazy=", "<script src=")
    text = re.sub(
        '<link rel="stylesheet" href="(style|site).css" */?>',
        lambda m: "<style>" + (root / (m[1]+".css")).read_text() + "</style>",
        text,
    )
    text = re.sub(
        '<script src="([^"]+)"></script>',
        lambda m: "<script>" + (root / m[1]).read_text() + "</script>",
        text,
    )
    Path(sys.argv[1]).write_text(text)
