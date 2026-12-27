"""Kjør i en tom arbeidsmappe. Krever Python 3.10+, curl og pdftotext."""

from pathlib import Path
import json, subprocess, concurrent.futures, sys

root = Path(__file__).resolve().parent


def fetch(item):
    path, url = item
    p = Path(path)
    p.parent.mkdir(exist_ok=True, parents=True)
    if not p.is_file():
        temp = p.with_suffix(p.suffix + ".part")
        subprocess.run(
            ["curl", "-fsSL", "--retry", "2", url, "-o", str(temp)], check=True
        )
        temp.rename(p)
    if path.endswith(".pdf"):
        subprocess.run(["pdftotext", "-layout", path, path[:-3] + "txt"], check=True)


if __name__ == "__main__":
    files = json.loads((root / "sources.json").read_text())
    if (root / "proposals.json").exists():
        files.update(json.loads((root / "proposals.json").read_text()))
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch, files.items()))
    for f in ("budget", "account", "pack", "references", "bundle"):
        script = root / (f + ".py")
        if script.exists():
            subprocess.run([sys.executable, str(script)], check=True)
