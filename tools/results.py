"""Build agency operating costs and published performance indicators. Run after workforce.py."""

import base64, csv, gzip, json, re, io, zipfile, subprocess, html
from pathlib import Path
from collections import defaultdict, Counter
from decimal import Decimal
from datetime import datetime
from zoneinfo import ZoneInfo
from pack import root, write

cache = root / ".cache" / "results"
cache.mkdir(parents=True, exist_ok=True)


def fetch(name, url):
    f = cache / name
    if not f.exists():
        subprocess.run(
            ["curl", "-fsSL", "--retry", "3", url, "-o", str(f) + ".tmp"], check=True
        )
        Path(str(f) + ".tmp").replace(f)
    return f


def load_staff():
    parts = sorted((root / "data").glob("staffData*.js"))
    return json.loads(
        gzip.decompress(
            base64.b64decode("".join(p.read_text().split('"')[-2] for p in parts))
        )
    )["org"]


def operating(org):
    costs = {k: {} for k in org}
    for y in range(2016, 2026):
        for net in [False, True]:
            fn = f"statsregnskapet_aar_{y}.zip"
            path = root / "staffing" / f"srs{y}.zip" if net else root / "inputs" / fn
            target = {
                k for k in org if org[k]["series"].get(str(y), {}).get("net") == net
            }
            sums = Counter()
            with zipfile.ZipFile(path) as z, z.open(z.namelist()[0]) as src:
                rows = csv.reader(
                    io.TextIOWrapper(src, encoding="latin1"), delimiter=";"
                )
                headers = next(rows)
                i = headers.index("Virksomhet_id")
                j = headers.index("Artskonto_id")
                chapter = None if net else headers.index("Kapittel_id")
                for r in rows:
                    if r[0] != str(y) or r[i] not in target or not r[j].isdigit():
                        continue
                    # SPK also books pension subsidies and insurance on operating posts.
                    if chapter is not None and r[i] == "982583462" and r[chapter] != "2470":
                        continue
                    account = int(r[j])
                    if not net and r[14] != "Utgifter til drift":
                        continue
                    if 500 <= account < 800 or 400 <= account < (500 if net else 470):
                        sums[r[i]] += Decimal(r[-1].replace(",", "."))
            for k, amount in sums.items():
                costs[k][str(y)] = round(amount)
    return costs


if __name__ == "__main__":
    org = load_staff()
    path = cache / "operating-v2.json"
    if not path.exists():
        path.write_text(json.dumps(operating(org)))


def add(out, k, name, kind, unit, values, src, note=""):
    if not values:
        return
    assert k in out
    out[k]["metrics"].append(
        dict(name=name, kind=kind, unit=unit, values=values, src=src)
    )
    if note:
        out[k]["note"] = note


def university(out, first=2016, last=2025, fetch=fetch):
    ids = "918108467 997058925 977027233 974761106 971519363 971567376 974809672 911770709 917641404 971555483 971526378 971564679 970940243 970546200 974789523 971526033 969159570 970422528 874789542 974767880 971035854".split()
    codes = "0264/1177 0257/1175 6220 1210 0217 0256 0236 0259/1176 0238 0232 1220 1160 1174 1171 1240 1260 1173 1130 1120 1150 1110".split()
    cross = {v: k for k, cs in zip(ids, codes, strict=True) for v in cs.split("/")}
    uri = "https://dbh-data.dataporten-api.no/Tabeller/bulk-csv?rptNr=750"
    fields = {
        "1": ("Bachelor på normert tid", "quality", "%"),
        "2": ("Master på normert tid", "quality", "%"),
        "4": ("Studentenes vurdering av studiekvaliteten", "quality", "av 5"),
        "14": ("Avlagte studiepoeng (teller i DBH 14)", "volume", "poeng"),
        "6": ("Publiseringspoeng (teller i DBH 6)", "volume", "poeng"),
    }
    vals = defaultdict(dict)
    for r in list(csv.reader(fetch("750.csv", uri).open()))[1:]:
        k, field, y = cross.get(r[0]), r[2], r[4]
        if not k or field not in fields or not str(first) <= y <= str(last):
            continue
        v = r[5] if field in ("6", "14") else r[7]
        if not v.strip() or not r[6].strip() or float(r[6]) <= 0:
            continue
        if field == "4" and float(v) <= 0:
            continue
        assert y not in vals[k, field], (k, y, field)
        vals[k, field][y] = round(float(v), 2)
    for k in ids:
        for field, info in fields.items():
            add(
                out,
                k,
                *info,
                vals[k, field],
                uri,
                "Studiepoeng og publiseringspoeng er aktivitet. Studiekvalitet er studentenes vurdering. Endringer i fagtilbud og studentkull kan påvirke tallene.",
            )


def counties(out, first=2023, last=2025, fetch=fetch):
    ids = "974764067 974763230 974760665 974762994 974761645 974764687 967311014 974764350 974762501 974761319".split()
    names = [
        "Møre og Romsdal",
        "Rogaland",
        "Vestland",
        "Agder",
        "Innlandet",
        "Nordland",
        "Troms og Finnmark",
        "Trøndelag",
        "Vestfold og Telemark",
        "Østfold, Buskerud, Oslo og Akershus",
    ]
    cross = dict(zip(names, ids, strict=True))
    cross["Oslo og Viken"] = ids[-1]
    src = "https://nokkeltall.statsforvalteren.no/Display/Table?tableId=257&year="
    vals = defaultdict(dict)
    for y in map(str, range(first, last + 1)):
        s = fetch("sf" + y, src + y).read_text()
        assert f"Tabeller fra embetene - {y}" in s
        regions = re.findall('officeTitle">(.+?)</h3>', s)
        assert len(set(regions)) == len(ids)
        for label, js in zip(regions, re.findall("var data = (.+)", s), strict=True):
            k = cross[html.unescape(label).split(" i ")[-1]]
            d = json.JSONDecoder().raw_decode(js)[0]
            assert d["table"]["schemaId"] == 257 and "byggesaker" in d["table"]["title"]
            r = d["tbody"][0]
            n, w = int(r["behandlede_saker"]), int(r["behandlet_innen_frist"])
            assert 0 <= w <= n
            if n:
                vals[k, 0][y] = round(100 * w / n, 2)
                vals[k, 1][y] = n
    for k in ids:
        add(
            out,
            k,
            "Byggesaksklager behandlet innen 12 uker",
            "quality",
            "%",
            vals[k, 0],
            src + str(last),
            "Byggesaksklager utgjør bare en del av embetets oppgaver. Andelen beregnes av behandlede klager. Kilden har årsvalg.",
        )
        add(
            out,
            k,
            "Ferdigbehandlede byggesaksklager",
            "volume",
            "saker",
            vals[k, 1],
            src + str(last),
        )


def ministries(out, first=2023, last=2025, fetch=fetch, historical=False):
    cross = dict(
        zip(
            "ARI BABAD DFD END FIN FD HHD JUJUD KLD KMDI KUKUD KUNSD LMD NFD SD SMK UD".split(),
            "983887457 972417793 932384469 977161630 972417807 972417823 983887406 972417831 972417882 972417858 972417866 872417842 972417874 912660680 972417904 972417777 972417920".split(),
            strict=True,
        )
    )
    for other, key in dict(
        UDUT="UD", KUNFORSK="KUNSD", NFDFH="NFD", OED="END", DIGFOR="DFD"
    ).items():
        cross[other] = cross[key]

    if historical:
        for key, aliases in {
            "ARI": "ABD ASD ABS AIDA AID",
            "BABAD": "BBD BLD BARNL BLDII BLID BLDI",
            "HHD": "HOD HODH HODE",
            "JUJUD": "JD JBD JJD JBI SJD",
            "KMDI": "KRD KMD KOMMOD DIKOD",
            "KUKUD": "KD KKD KKI KKDK",
            "KUNSD": "KUND KUNDI",
            "NFD": "FISK NFDFISK FND NH",
            "KLD": "MDK",
        }.items():
            for alias in aliases.split():
                cross[alias] = cross[key]

    def day(s):
        return datetime.fromtimestamp(
            int(re.search(r"-?\d+", s)[0]) / 1000, ZoneInfo("Europe/Oslo")
        ).date()

    src = "https://data.stortinget.no/dokumentasjon-og-hjelp/sporsmal/"
    rows = defaultdict(list)
    for start in range(first - 1, last + 1):
        uri = f"https://data.stortinget.no/eksport/skriftligesporsmal?sesjonid={start}-{start+1}&format=json"
        data = json.loads(fetch("st" + str(start)[2:], uri).read_text())
        assert data["sesjon_id"] == f"{start}-{start+1}" and data["sporsmal_liste"]
        for q in data["sporsmal_liste"]:
            if not q["besvart_dato"] or not q["sendt_dato"]:
                continue
            k = cross.get(
                q["besvart_pa_vegne_av_minister_id"] or q["besvart_av_minister_id"]
            )
            end = day(q["besvart_dato"])
            if k and first <= end.year <= last:
                days = (end - day(q["sendt_dato"])).days
                if days >= 0:
                    rows[k, str(end.year)].append(days)
    for k in set(cross.values()):
        series = {y: r for (i, y), r in rows.items() if i == k and len(r) >= 10}
        add(
            out,
            k,
            "Tid til svar på skriftlige stortingsspørsmål",
            "time",
            "dager",
            {y: round(sum(r) / len(r), 2) for y, r in series.items()},
            src,
            "Avgrenset til statsrådens svar til Stortinget. Gjennomsnittlige kalenderdager fra sendt til besvart, gruppert etter svarår og statsrådsportefølje. Minst ti svar. Sier lite om kvaliteten på politikk, utredninger og etatsstyring.",
        )
        add(
            out,
            k,
            "Besvarte skriftlige spørsmål",
            "context",
            "svar",
            {y: len(r) for y, r in series.items()},
            src,
        )


if __name__ == "__main__":
    out = json.loads((root / "tools" / "mandates.json").read_text())
    assert set(out) == set(org)
    costs = json.loads(path.read_text())
    for k, v in out.items():
        v["costs"] = costs[k]
        v.setdefault("metrics", [])
    university(out)
    counties(out)
    ministries(out)
    write("resultData", out)
    print(Counter(len(v["metrics"]) for v in out.values()))
