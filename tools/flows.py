"""Normalize separate source universes. No additive join across procurement registers."""

import json, re, subprocess, datetime as dt, calendar, time
from collections import Counter, defaultdict
from decimal import Decimal
from audit_data import read, digest, root
from pack import write

cache = root / ".cache/trace"
cache.mkdir(parents=True, exist_ok=True)
ted = "https://api.ted.europa.eu/v3/notices/search"
doffin = "https://api.doffin.no/webclient/api/v2/search-api/search"
grants = "https://tilskudd.lottstift.no/api/download/allocation-to-volunteers?year="
fields = "publication-number buyer-name buyer-identifier winner-name winner-identifier winner-selection-status framework-agreement-lot result-value-notice result-value-cur-notice title-proc publication-date notice-type procedure-identifier notice-identifier notice-version change-notice-version-identifier main-classification-proc".split()


def call(url, body=None):
    args = ["curl", "-fsSL", "--retry", "3", "--max-time", "90", url]
    if body is not None:
        args += ["-H", "Content-Type: application/json", "--data", json.dumps(body)]
    time.sleep(0.45)
    return subprocess.check_output(args)


def ted_rows(year):
    q = f"buyer-country = NOR AND form-type = result AND publication-date >= {year}0101 AND publication-date <= {year}1231"
    rows = []
    for page in range(1, 41):
        d = json.loads(call(ted, dict(query=q, fields=fields, limit=250, page=page)))
        if d.get("timedOut"):
            raise ValueError("Partial TED response")
        for x in d["notices"]:
            x.pop("links", None)
            rows.append(x)
        if len(rows) >= d["totalNoticeCount"]:
            break
    if (
        not rows
        or len(rows) != len({r["publication-number"] for r in rows})
        or len(rows) != d["totalNoticeCount"]
    ):
        raise ValueError("TED coverage")
    return rows


def national(a, b):
    # Split dense windows instead of trusting unstable relevance pagination.
    q = dict(
        numHitsPerPage=100,
        page=1,
        searchString="",
        sortBy="RELEVANCE",
        facets={
            "type": {"checkedItems": ["RESULT"]},
            "publicationDate": {"from": str(a), "to": str(b)},
        },
    )
    d = json.loads(call(doffin, q))
    if d["numHitsTotal"] > 100:
        if a == b:
            raise ValueError("Doffin day too dense")
        m = a + (b - a) // 2
        return national(a, m) + national(m + dt.timedelta(days=1), b)
    if len(d["hits"]) != d["numHitsTotal"]:
        raise ValueError("Doffin coverage")
    return [
        {
            k: h.get(k)
            for k in ("id", "heading", "publicationDate", "buyer", "sentToTed", "type")
        }
        for h in d["hits"]
    ]


def month(m):
    path = cache / f"doffin-{m}.json"
    if not path.exists():
        a = dt.date(2025, m, 1)
        data = []
        while a.month == m:
            b = min(
                a + dt.timedelta(days=4), a.replace(day=calendar.monthrange(2025, m)[1])
            )
            data += national(a, b)
            a = b + dt.timedelta(days=1)
        if not data or len({x["id"] for x in data}) != len(data):
            raise ValueError("Doffin duplicates or no coverage")
        path.write_text(json.dumps(data, ensure_ascii=False))
    return json.loads(path.read_text())


def org(value):
    n = re.sub(r"\s+", "", str(value).upper()).removeprefix("NO").removesuffix("MVA")
    if (
        re.fullmatch("[89][0-9]{8}", n)
        and sum(int(i) * w for i, w in zip(n, [3, 2, 7, 6, 5, 4, 3, 2, 1])) % 11 == 0
    ):
        return n


def one(v):
    return v[0] if isinstance(v, list) and len(v) == 1 else None


def label(x):
    return x.get("nob") or x.get("eng") or next(iter(x.values()), "")


def clean(s):
    return " ".join((s or "").split())


def norm(s):
    return re.sub(r"[^a-zæøå0-9]", "", s.casefold())


def contracts(rows):
    freq = Counter(r.get("procedure-identifier") for r in rows)
    notices = Counter(r.get("notice-identifier") for r in rows)
    old = {str(r.get("change-notice-version-identifier"))[:36] for r in rows}
    for r in rows:
        p = r.get("procedure-identifier")
        if (
            not r.get("notice-identifier")
            or not p
            or freq[p] != 1
            or notices[r.get("notice-identifier")] != 1
            or r.get("notice-identifier") in old
            or r.get("change-notice-version-identifier")
        ):
            continue
        if (
            r.get("winner-selection-status") != ["selec-w"]
            or r.get("result-value-cur-notice") != "NOK"
        ):
            continue
        buyer = org(one(r.get("buyer-identifier")))
        recipient = org(one(r.get("winner-identifier")))
        bn = one(label(r.get("buyer-name", {})))
        rn = one(label(r.get("winner-name", {})))
        if not all([buyer, recipient, bn, rn]) or buyer == recipient:
            continue
        value = Decimal(r.get("result-value-notice") or "0")
        if not 1 < value < 9e13:
            continue
        form = one(r.get("framework-agreement-lot"))
        if form not in ("none", "fa-wo-rc", "fa-w-rc"):
            continue
        yield dict(
            kind="ted" if form == "none" else "frame",
            id=r["publication-number"],
            date=r["publication-date"][:10],
            buyer=buyer,
            source=clean(bn),
            recipient=recipient,
            name=clean(rn),
            value=float(value),
            title=clean(label(r.get("title-proc", {}))),
            code=one(r.get("main-classification-proc")) or "",
            procedure=p,
        )


def allocations(path, y, aliases):
    import openpyxl

    book = openpyxl.load_workbook(path.open("rb"), read_only=True)
    if book.sheetnames != ["Tilskuddsordninger", "Enkeltstående tilskudd"]:
        raise ValueError("Unknown grant sheets")
    for j, sheet in enumerate(book):
        sheet.reset_dimensions()
        rows = sheet.iter_rows(values_only=True)
        header = next(rows)
        if (
            header[15] != "Tildelt beløp"
            or header[7 + j] != "Mottaker organisasjonsnummer"
            or header[3] != "Budsjettår"
        ):
            raise ValueError("Grant headers")
        for i, r in enumerate(rows, 2):
            if r[3] != y:
                raise ValueError("Wrong year")
            if (r[15] or 0) < 1000000:
                continue
            n = org(r[7 + j])
            if not n or not r[8 + j]:
                continue
            title = clean(r[16])
            yield dict(
                kind="grant",
                date=str(y),
                id=f"{y}-{j+1}-{i}",
                buyer=aliases.get(norm(r[0]), "g" + norm(r[0])),
                source=clean(r[0]),
                recipient=n,
                name=clean(r[8 + j]),
                value=r[15],
                code=r[2],
                ministry=r[1],
                scheme=r[4] if not j else "Enkeltstående tilskudd",
                forward=bool(j and r[4] != "Nei"),
                title=title or "Uten tiltaksnavn",
            )
    book.close()


def enrich(rows):
    buckets = defaultdict(list)
    shared = defaultdict(list)
    for r in rows:
        k = r["kind"], r["date"][:4]
        if k[0] == "national" or r.get("forward"):
            continue
        buckets[k, r["buyer"]].append(r)
        name = norm(r["title"])
        if k[0] == "grant" and len(name) >= 18 and name != "utentiltaksnavn":
            shared[k, r["recipient"], name].append(r)
    for group in shared.values():
        if len({r["buyer"] for r in group}) > 1:
            for r in group:
                r["overlap"] = True
    stats = {}
    for ((kind, year), buyer), group in buckets.items():
        values = Counter()
        repeats = Counter()
        for r in group:
            values[r["recipient"]] += r["value"]
            if kind != "grant" and r["code"]:
                repeats[r["recipient"], r["code"]] += 1
        for r in group:
            if repeats[r["recipient"], r["code"]] > 1:
                r["repeat"] = repeats[r["recipient"], r["code"]]
        total = sum(values.values())
        top = values.most_common(1)[0]
        stats[f"{kind}/{year}/{buyer}"] = [
            len(group),
            len(values),
            total,
            round(10000 * sum((v / total) ** 2 for v in values.values())),
            top[0],
            round(100 * top[1] / total, 2),
        ]
    return stats


def build(refresh=False):
    a = read("audit")
    aliases = {norm(v["name"]): k for k, v in a["entities"].items()}
    aliases.update({norm(v[1]): v[0] for v in a["contacts"].values()})
    raw = []
    sources = {}
    for y in range(2024, 2027):
        path = cache / f"{y}.json"
        if not path.exists() or (refresh and y == 2026):
            path.write_text(json.dumps(ted_rows(y), ensure_ascii=False))
        items = json.loads(path.read_text())
        sources[f"TED {y}"] = [len(items), digest(path.read_bytes())]
        raw += items
    rows = list(contracts(raw))
    for y in [2025, 2026]:
        path = cache / f"grants{y}.xlsx"
        if not path.exists() or (refresh and y == 2026):
            path.write_bytes(call(grants + str(y)))
        subset = list(allocations(path, y, aliases))
        if not subset:
            raise ValueError("No grants")
        sources[f"Tilskudd {y}"] = [len(subset), digest(path.read_bytes())]
        rows += subset
    notices = sum((month(m) for m in range(1, 13)), [])
    sources["Doffin 2025"] = [
        len(notices),
        digest(json.dumps(notices, sort_keys=True).encode()),
    ]
    for h in notices:
        b = one(h["buyer"])
        if (
            h["sentToTed"] is not False
            or not b
            or not org(b["organizationId"])
            or not h["publicationDate"].startswith("2025-")
        ):
            continue
        rows.append(
            dict(
                kind="national",
                buyer=org(b["organizationId"]),
                source=clean(b["name"]),
                date=h["publicationDate"],
                id=h["id"],
                title=clean(h["heading"]),
                code=h["type"],
            )
        )
    rows.sort(key=lambda r: (r["date"], r["id"]), reverse=True)
    stats = enrich(rows)
    print(
        Counter(r["kind"] for r in rows),
        sum("overlap" in r for r in rows),
        sum("repeat" in r for r in rows),
    )
    write("flowData", dict(rows=rows, stats=stats, sources=sources))


if __name__ == "__main__":
    import sys

    build("--refresh" in sys.argv)
