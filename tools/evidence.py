"""Page finder for versioned documents. A keyword match never proves delivery."""

from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import re, subprocess
from flows import cache, read, call, digest, write
from delivery import urls, road, nav, police, tax

terms = {
    "saving": r"innsparing|sparekrav|kostnadsreduksjon|budsjettkutt",
    "benefit": r"gevinstrealis|realiserte gevinst|forventede gevinst|nytteverknad",
    "delay": r"forsinkel|forseink|fristbrudd|fristbrot",
    "target": r"resultatkrav|målkrav|måltall|måltal\b|styringsparamet",
    "project": r"kostnadsramm|styringsramm|kostnadsoverskr|sluttkostnad",
    "work": r"nedbemann|bemanningsreduksjon|reduksjon i (?:antall )?årsverk",
    "consult": r"konsulentbruk|konsulentutgift|konsulentteneste|konsulenttjeneste",
}


def scan(text):
    result = defaultdict(list)
    for n, p in enumerate(text.split("\f"), 1):
        clean = " ".join(re.sub(r"-\s*\n\s*", "", p.casefold()).split())
        for key, rx in terms.items():
            if re.search(rx, clean):
                result[key].append(n)
    return result


def index(pair):
    url, orgs = pair
    path = cache / (digest(url.encode()) + ".pdf")
    for key, (src, _) in read("delivery")["sources"].items():
        if src == url and (cache / ("nav" if key == nav else key)).exists():
            path = cache / ("nav" if key == nav else key)
    out = dict(url=url, orgs=sorted(orgs))
    try:
        if not path.exists():
            raw = call(url)
            if b"%PDF" not in raw[:1024]:
                raise ValueError("Not a PDF")
            path.write_bytes(raw)
        s = subprocess.check_output(
            ["pdftotext", "-q", "-layout", str(path), "-"], timeout=60
        ).decode()
        if len(s.strip()) < 150:
            raise ValueError("Missing text layer")
        out.update(pages=s.count("\f"), hits=scan(s), hash=digest(path.read_bytes()))
    except (ValueError, subprocess.SubprocessError) as err:
        out["error"] = type(err).__name__
        print(url, err, flush=True)
    return out


def build():
    refs = defaultdict(set)
    for k, e in read("result").items():
        for m in e["metrics"]:
            url = m.get("src", "").split("#")[0]
            if url.startswith("https://") and ".pdf" in url.lower():
                refs[url].add(k)
    refs[urls["letter"]].add(road)
    refs[urls["rr"]].update([nav, police, tax])
    with ThreadPoolExecutor(3) as pool:
        docs = list(pool.map(index, sorted(refs.items())))
    print(
        "Documents",
        len(docs),
        "unavailable",
        sum("error" in r for r in docs),
        "pages",
        sum(r.get("pages", 0) for r in docs),
    )
    write("evidenceData", docs)


if __name__ == "__main__":
    build()
