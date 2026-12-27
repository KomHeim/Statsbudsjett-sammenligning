"""Download and validate DFØ cash data. Keep fine-grained facts outside Pages."""

import base64, csv, gzip, hashlib, io, json, os, subprocess, zipfile
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path
from pack import root

cache = root / ".cache/audit"
cache.mkdir(parents=True, exist_ok=True)
base = "https://statsregnskapet.dfo.no/nedlasting/"
schema = "cash-1"
end = 2025


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(name):
    files = sorted((root / "data").glob(name + "Data*.js"))
    packed = "".join(f.read_text().split('"')[-2] for f in files)
    return json.loads(gzip.decompress(base64.b64decode(packed)))


def fetch(name, refresh):
    path = Path(os.getenv("DFO_DIR", cache)) / name
    if not path.exists() or refresh:
        tmp = path.with_suffix(".partial")
        command = ["curl", "-fsSL", "--retry", "3", "--max-time", "180"]
        if path.exists() and path.with_suffix(".etag").exists():
            command += ["--etag-compare", str(path.with_suffix(".etag"))]
        tmp.unlink(missing_ok=True)
        subprocess.run(
            command + ["--etag-save", str(tmp) + ".etag", base + name, "-o", str(tmp)],
            check=True,
        )
        if tmp.exists() and tmp.stat().st_size:
            with zipfile.ZipFile(tmp) as z:
                if z.testzip():
                    raise ValueError(name)
            tmp.replace(path)
            Path(str(tmp) + ".etag").replace(path.with_suffix(".etag"))
    return path


def scope(k, chapter, account, kind):
    return (
        kind == "Utgifter til drift"
        and (400 <= account <= 469 or 500 <= account <= 799)
        and (k != "982583462" or chapter == "2470")
    )


def aggregate(path, year):
    raw_hash = digest(path.read_bytes())
    key = f"{schema}-{raw_hash}"
    stored = cache / (key + ".json")
    facts = cache / (key + ".csv.gz")
    if stored.exists() and facts.exists():
        result = json.loads(stored.read_text())
        if result["year"] != year:
            raise ValueError("Unexpected period")
        return result
    monthly = defaultdict(Counter)
    advisors = defaultdict(Counter)
    posts = defaultdict(Counter)
    departments = defaultdict(set)
    names = defaultdict(set)
    periods = set()
    with zipfile.ZipFile(path) as z, z.open(z.namelist()[0]) as src, gzip.open(
        facts, "wt", encoding="utf8"
    ) as out:
        rows = csv.reader(io.TextIOWrapper(src, encoding="latin1"), delimiter=";")
        headers = next(rows)
        fields = [
            "År",
            "Periode",
            "Virksomhet_id",
            "Virksomhet",
            "Kapittel_id",
            "Post_id",
            "Artskonto_id",
            "Post_type",
            "Fagdepartement_id",
            "Beløp",
        ]
        idx = [headers.index(f) for f in fields]
        writer = csv.writer(out)
        writer.writerow(
            [
                "entity_id",
                "agency_code",
                "level",
                "year",
                "month",
                "ministry",
                "chapter",
                "post",
                "account",
                "kind",
                "nominal_ore",
                "source_sha256",
            ]
        )
        for row in rows:
            y, period, k, name, ch, post, art, kind, dept, amount = (
                row[i] for i in idx
            )
            m = int(period[-2:])
            if y != str(year) or period != f"{year}{m:02d}" or not 1 <= m <= 12:
                raise ValueError(f"Unexpected year or month {period}")
            periods.add(m)
            if not art.isdigit() or not scope(k, ch, int(art), kind):
                continue
            cents = Decimal(amount.replace(",", ".")) * 100
            if not cents.is_finite() or int(cents) != cents:
                raise ValueError(amount)
            v = int(cents)
            writer.writerow(
                [
                    "NO-" + k,
                    k,
                    "state",
                    year,
                    m,
                    dept,
                    ch,
                    post,
                    art,
                    "cash_operations",
                    v,
                    raw_hash,
                ]
            )
            monthly[k][m] += v
            if 670 <= int(art) <= 673:
                advisors[k][art] += v
            posts[k][post.strip() or "0"] += v
            departments[k].add(dept)
            names[k].add(name.strip())
    if (
        not periods
        or periods != set(range(1, max(periods) + 1))
        or (year <= end and max(periods) != 12)
    ):
        raise ValueError(f"Missing months in {year}")
    entities = {}
    for k, months in monthly.items():
        if sum(months.values()) != sum(posts[k].values()):
            raise ValueError(k)
        entities[k] = dict(
            months=[months.get(i) for i in range(1, max(periods) + 1)],
            consultants=dict(advisors[k]),
            posts=dict(posts[k]),
            departments=sorted(departments[k]),
            names=sorted(names[k]),
        )
    result = dict(
        year=year,
        url=base + path.name,
        sha256=raw_hash,
        months=max(periods),
        rows=entities,
    )
    tmp = stored.with_suffix(".tmp")
    tmp.write_text(json.dumps(result))
    tmp.replace(stored)
    print(year, len(entities), len(periods), flush=True)
    return result


def ledger(refresh=False):
    current = fetch("statsregnskapet_hittil_i_aar.zip", refresh)
    with zipfile.ZipFile(current) as z, z.open(z.namelist()[0]) as src:
        year = int(
            next(
                csv.DictReader(io.TextIOWrapper(src, encoding="latin1"), delimiter=";")
            )["År"]
        )
    if year not in (2026, 2027):
        raise ValueError(
            "Check the incoming year and update the CPI series before publishing"
        )
    panels = {
        str(y): aggregate(fetch(f"statsregnskapet_aar_{y}.zip", refresh), y)
        for y in range(2016, year)
    }
    if any(p["months"] != 12 for p in panels.values()):
        raise ValueError("Expected closed calendar years")
    panels[str(year)] = aggregate(current, year)
    return panels


def contacts(ids, refresh):
    import warnings

    url = "https://data.brreg.no/enhetsregisteret/api/enheter?"
    result = {}
    ids = sorted(ids)
    for query in ["organisasjonsform=KOMM&size=500"] + [
        "organisasjonsnummer=" + ",".join(ids[i : i + 60]) + "&size=100"
        for i in range(0, len(ids), 60)
    ]:
        path = cache / ("addresses-" + digest(query.encode())[:12] + ".json")
        if refresh or not path.exists():
            try:
                raw = subprocess.check_output(
                    ["curl", "-fsSL", "--retry", "2", "--max-time", "45", url + query]
                )
                items = json.loads(raw)["_embedded"]["enheter"]
                if not items:
                    raise ValueError("empty register")
                path.write_bytes(raw)
            except (subprocess.CalledProcessError, KeyError, ValueError):
                warnings.warn("Could not update Brønnøysund contact data")
                if not path.exists():
                    continue
        for e in json.loads(path.read_bytes())["_embedded"]["enheter"]:
            k = e["organisasjonsnummer"]
            code = (
                e.get("forretningsadresse", {}).get("kommunenummer")
                if query.startswith("organisasjonsform")
                else k
            )
            if code and not e.get("slettedato"):
                p = e.get("postadresse") or e.get("forretningsadresse") or {}
                result[code] = [
                    k,
                    e["navn"],
                    ", ".join(
                        p.get("adresse", [])
                        + [
                            (
                                p.get("postnummer", "") + " " + p.get("poststed", "")
                            ).strip()
                        ]
                    ),
                ]
    return result
