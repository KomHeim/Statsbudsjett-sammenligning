"""Lag henvisninger til postomtale og avsnitt i offentlige dokumenter."""

from pack import root, load, write
from account import clean
from pathlib import Path
from collections import defaultdict
import re

rules = {
    "flytting mellom poster": r"flytt|ompost|omdispon|rammeoverf|innlemm",
    "antall mottakere eller aktivitetsnivå": r"fleire|flere|færre|talet på|antall|volum|aktivitetsvekst",
    "satser og regulering": r"sats[ae]|grunnbeløp|regulering",
    "lønn eller pensjon": r"lønns|pensjonskost",
    "valuta eller renter": r"valuta|kronekurs|rentenivå",
    "avvikling eller tidsbegrensning": r"eingongs|engangs|midlertidig|mellombels|utfasing|avvikl",
    "regelverk": r"regelendring|regelverk|lovendring|lovendri",
    "pris eller kostnadsvekst": r"prisvekst|kostnadsvekst|auka kostnader|økte kostnader",
    "investeringer": r"byggeprosjekt|investerings|anskaffels",
    "internasjonale forhold": r"ukraina|flyktning|valutakurs",
    "pandemien": r"korona|covid|pandemien",
}
patterns = [re.compile(t) for t in rules.values()]
topics = list(rules)
heads = re.compile(r'<h\d class="K-(?:TIT|DEL)-(BUDKAP|POST)">(.*?)</h\d>', re.S)
para = re.compile('<p id="([^"]+)">(.*?)</p>', re.S)
posts = defaultdict(dict)
chapters = defaultdict(dict)
reports = defaultdict(dict)
for path, url in load(root / "tools/proposals.json").items():
    y = int(path[5:9])
    src = Path(path).read_text()
    items = list(heads.finditer(src))
    k = None
    for i, m in enumerate(items):
        num = re.match(r"(?:Kap\.?|Post) *(\d+)\b", clean(m[2]), re.I)
        if m[1] == "BUDKAP":
            k = int(num[1]) if num else None
        if not k or not num:
            continue
        segment = src[
            m.end() : items[i + 1].start() if i + 1 < len(items) else len(src)
        ]
        anchor = re.search(
            r'<div id="([^"]+)"[^>]*>\s*$', src[max(0, m.start() - 135) : m.start()]
        )
        if not anchor:
            anchor = re.search(r' id="([^"]+)"', segment)
        if not anchor:
            continue
        link = url + "#" + anchor[1]
        if m[1] == "BUDKAP":
            chapters[y][k] = link
            continue
        code = 100 * k + int(num[1])
        item = [link]
        for h, x in para.findall(segment):
            t = clean(x).lower()
            if not re.search(
                "auka|øker|økning|vekst|endr|redus|flytt|nedgang|auke|styrk|skyld|kjem av|følgje av|foresl|føresl|lågare|høyere|lavere",
                t,
            ):
                continue
            hit = [j for j, f in enumerate(patterns) if f.search(t)]
            if hit:
                item.extend([hit[0], url + "#" + h])
                break
        posts[y][code] = item
for path, url in load(root / "tools/sources.json").items():
    if not path.endswith("-comment.html"):
        continue
    y = int(path[7:11])
    for h, x in para.findall(Path(path).read_text()):
        for k, p in re.findall(
            r"kap\.\s*(\d{1,4}),?\s*post\s*(\d{1,2})\b", clean(x).lower()
        ):
            reports[y].setdefault(int(k) * 100 + int(p), url + "#" + h)
for y in sorted(posts):
    print(y, len(posts[y]))
write("refsData", dict(posts=posts, chapters=chapters, reports=reports, topics=topics))
