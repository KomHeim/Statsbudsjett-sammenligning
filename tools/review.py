"""Service results, thresholds and primary source passages for the 2025 review."""

from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
import re, subprocess, json
from account import clean
from audit_data import digest, read
from delivery import urls, nav, road, police, tax
from flows import cache, call
from monitor import home, encode

directions = {"quality": 1, "time": -1, "error": -1, "backlog": -1, "adverse": -1}


def result(m, strict=False):
    a, b = [m["values"].get(y) for y in ("2024", "2025")]
    if m["kind"] not in directions:
        return "excluded"
    if a is None or b is None or a < 0:
        return "missing"
    percentage = m["unit"] == "%"
    delta = b - a if percentage or not a else 100 * (b / a - 1)
    threshold = (
        (1 if strict else 0.5) if percentage else ((5 if strict else 2) if a else 0)
    )
    if abs(delta) <= threshold + 1e-9:
        return "stable"
    return "better" if directions[m["kind"]] * delta > 0 else "worse"


def assess(metrics, strict=False):
    signs = [result(m, strict) for m in metrics]
    c = Counter(signs)
    n = c["better"] + c["stable"] + c["worse"]
    group = (
        "missing"
        if not n
        else (
            "mixed"
            if c["better"] and c["worse"]
            else (
                "single"
                if n == 1 and c["worse"]
                else (
                    "all"
                    if c["worse"] == n
                    else "some" if c["worse"] else "better" if c["better"] else "stable"
                )
            )
        )
    )
    return dict(
        group=group,
        signs=signs,
        n=n,
        **{k: c[k] for k in ["better", "stable", "worse", "missing", "excluded"]},
    )


# Each editorial summary depends on a previously inspected page or paragraph.
notes = {
    (nav, 119): (
        "forsinket lønnsoppgjør",
        "Lønn og årsverk",
        "NAV forklarer at etterbetalingen fra lønnsoppgjøret i 2024 ble bokført i 2025. Etaten anslår hel- og delårseffekten av oppgjøret til om lag 560 mill. kr og viser også til 498 flere årsverk. Beløpet overlapper lønnsleddene i beregningen.",
    ),
    (tax, 57): (
        "økningen på 42 mill.",
        "Konsulenter · post 22",
        "Skatteetaten knytter 42 mill. kr i økte konsulentkjøp på post 22 til opptrapping av Fremtidens innkreving og Altinn-arbeid, motvirket av to avsluttede prosjekter. Dette er én post, mens totalen over dekker flere.",
    ),
    (police, 72): (
        "helårsvirkning i 2025",
        "Finansiering",
        "Politiet viser til at økte bevilgninger fra våren 2024 fikk helårsvirkning i 2025. Etaten peker på grunnfinansiering og innsats mot kriminelle nettverk. Det angir formål, uten å tallfeste virkningen på driften.",
    ),
    (road, 10): (
        "gående og syklende",
        "Oppdrag i tildelingsbrevet",
        "Departementet prioriterer tiltak for gående og syklende i store byområder og ber om en ny sikkerhetsindikator. Brevet beskriver et oppdrag. Utgiftene må kontrolleres i regnskapet.",
    ),
    ("987879696", 13): (
        "enslige mindreårige og barnefamilier",
        "Ventetid · overlappende mål",
        "IMDi omtaler samlet ventetid på 3,1 mot 3,0 måneder som omtrent uendret. For gruppen uten kollektiv beskyttelse i mottak økte den fra 4,9 til 6,2 måneder. Gruppen inngår i totalen. Dette er ikke to uavhengige bekreftelser.",
    ),
    ("988681954", "kap4-p799"): (
        "flere kompliserte saker",
        "Saksmengde og kompleksitet",
        "Diskrimineringsnemnda viser til større saksmengde, økt restanse og flere kompliserte saker. Nemnda avsluttet 661 klagesaker mot 381 året før, men fikk 703 nye saker i 2025.",
    ),
    ("974761335", "kap4-p591"): (
        "fordi ventetida",
        "Mekling · to starttidspunkt",
        "Forbrukertilsynets snitt på 311 dager inkluderer kø før mekling. Departementet peker på lang ventetid for saker behandlet i første halvår. Fristbruddene gikk samtidig fra 285 til 21 når tiden måles fra oppstart av mekling.",
    ),
}
themes = {
    "Lønn": r"lønns(?:oppgjør|vekst|kostnad|utgift|regulering|økning)|etterbetaling|løns(?:oppgjer|vekst|utgift)",
    "Bemanning": r"årsverk|bemanning|nyansett|tilsette|flere ansatte|ledige stillinger|vakanse",
    "Konsulenter": r"konsulent(?:bruk|kjøp|kostnad|tjeneste|teneste|utgif)|innleie|innleige",
    "Andre driftskostnader": r"driftskostnad|driftsutgift|husleie|pensjonspremie|pensjonskostnad|leiekostnad",
    "Saksbehandling": r"saksbehandlings?tid|ventetid|restans|handsamingstid|saksmengd|saksinngang",
}
reason = re.compile(
    r"\b(?:skyldes|skyldast|skuldast|fordi|kjem av|forklares med|forklarast med|som følge av|som følgje av|henger sammen med|heng saman med|på grunn av|årsaka til|årsaken til)\b",
    re.I,
)


def match(text):
    for sentence in re.split(r"(?<=[.!?])\s+(?=[A-ZÆØÅ])", text):
        if len(sentence) > 500 or not reason.search(sentence):
            continue
        keys = [k for k, rx in themes.items() if re.search(rx, sentence, re.I)]
        if keys:
            yield keys, sentence


def document(r):
    url = r["url"]
    path = cache / (digest(url.encode()) + ".pdf")
    if not path.exists() or digest(path.read_bytes()) != r.get("hash"):
        for k, (link, _) in read("delivery")["sources"].items():
            if link == url:
                path = cache / ("nav" if k == nav else k)
    if not path.exists() or digest(path.read_bytes()) != r.get("hash"):
        path = cache / (digest(url.encode()) + ".pdf")
        path.write_bytes(call(url))
    if digest(path.read_bytes()) != r.get("hash"):
        raise ValueError("Review changed report " + url)
    pages = (
        subprocess.check_output(["pdftotext", "-q", str(path), "-"], timeout=60)
        .decode()
        .split("\f")
    )
    k = r["orgs"][0]
    title = "Tildelingsbrev" if url == urls["letter"] else "Rapport"
    links = []
    hits = []
    for i, pg in enumerate(pages, 1):
        text = " ".join(re.sub(r"-\n(?=[a-zæøå])", "", pg).split())
        note = notes.get((k, i))
        if note and note[0] in text.casefold():
            links.append(
                dict(
                    topic=note[1],
                    summary=note[2],
                    label=f"{title} · PDF-side {i}",
                    url=url + "#page=" + str(i),
                )
            )
        for topics, s in match(text):
            if not re.search(r"202[67]|forventes|ventast|vil bli|foreslår", s, re.I):
                rank = (
                    4 * bool(re.search("skyldes|skyldast|skuldast", s, re.I))
                    + 2 * bool(re.search("2025|2024", s))
                    + int(7 <= len(s.split()) <= 22)
                )
                hits.append((rank, topics, i, s))
    # One short, complete sentence per source. Long passages get page pointers only.
    if not links:
        seen = set()
        for rank, topics, page, s in sorted(hits, key=lambda x: -x[0]):
            if not set(topics) - seen:
                continue
            entry = dict(
                topic=" · ".join(topics),
                label=f"{title} · PDF-side {page}",
                url=url + "#page=" + str(page),
            )
            if (
                not links
                and 7 <= len(s.split()) <= 22
                and s.endswith(".")
                and s[0].isupper()
                and not re.search(r"Side [0-9]|[A-ZÆØÅ]{6}|[Ii]nnhald", s)
            ):
                entry["extract"] = s
            links.append(entry)
            seen.update(topics)
            if len(links) >= 3:
                break
    return k, links


def proposal(pair):
    url, anchors = pair
    p = cache / (digest(url.encode()) + ".html")
    if not p.exists():
        p.write_bytes(call(url))
    doc = p.read_text()
    found = []
    for k, h in sorted(anchors):
        m = re.search(r'<p\b[^>]*\bid="' + re.escape(h) + '"[^>]*>(.*?)</p>', doc, re.S)
        if not m:
            continue
        text = clean(m[1])
        ref = dict(url=url + "#" + h, label="Prop. 1 S · " + h)
        note = notes.get((k, h))
        if note and note[0] in text.casefold():
            ref.update(topic=note[1], summary=note[2])
        else:
            keys = sorted({t for ts, _ in match(text) for t in ts})
            if not keys:
                continue
            ref.update(topic=" · ".join(keys))
        found.append((k, ref))
    return digest(p.read_bytes()), found


def build():
    results = read("result")
    docs = [d for d in read("evidence") if len(d["orgs"]) == 1 and d.get("hash")]
    anchors = defaultdict(set)
    for k, e in results.items():
        for m in e["metrics"]:
            url, _, h = m.get("src", "").partition("#")
            if url.startswith("https://www.regjeringen.no/no/dokumenter/prop") and h:
                anchors[url].add((k, h))
    out = {
        k: dict(
            normal=assess(e["metrics"]),
            strict=assess(e["metrics"], True),
            links=[],
            sources=[],
        )
        for k, e in results.items()
    }
    with ThreadPoolExecutor(3) as pool:
        for r, (k, links) in zip(docs, pool.map(document, docs)):
            out[k]["links"].extend(links)
            out[k]["sources"].append([r["url"], r["hash"]])
        for (url, refs), (sha, links) in zip(
            anchors.items(), pool.map(proposal, anchors.items())
        ):
            for k in sorted(set(x[0] for x in refs)):
                out[k]["sources"].append([url, sha])
            for k, ref in links:
                out[k]["links"].append(ref)
    print(
        "Source coverage",
        sum(bool(v["sources"]) for v in out.values()),
        "matches",
        sum(bool(v["links"]) for v in out.values()),
        "summaries",
        sum("summary" in x for r in out.values() for x in r["links"]),
    )
    (home / "review-data.js").write_bytes(b"window.reviewData=" + encode(out) + b";\n")


if __name__ == "__main__":
    build()
