"""Refresh historical service indicators. All data acquisition runs at build time."""

import base64, gzip, hashlib, json, re, subprocess, sys
from datetime import date
from itertools import product
from math import prod, isfinite
from time import time
import results, services
from audit_data import read, root

cache = root / ".cache/history"
cache.mkdir(parents=True, exist_ok=True)
output = root / "oversikt/historikk"
end = date.today().year - 1
refresh = "--refresh" in sys.argv
evidence = {}


def fetch(name, url, body=None):
    file = cache / (name.replace("st", "sess", 1) if name.startswith("st") else name)
    args = ["curl", "--compressed", "-gfsSL", "--max-time", "360", "--retry", "2", url]
    if body:
        args += ["-H", "Content-Type: application/json", "--data-binary", "@-"]
    # Revalidate closed parliamentary sessions quarterly.
    closed = name.startswith("st") and int(name[2:]) + 2000 < end - 1
    if not file.exists() or (refresh and (not closed or time() - file.stat().st_mtime > 90 * 86400)):
        response = subprocess.run(
            args, input=body, stdout=subprocess.PIPE, check=True
        ).stdout
        if not response:
            raise ValueError(name)
        if (
            body
            or name.endswith(".json")
            or name.startswith("st")
            or name.endswith(".data")
        ):
            json.loads(response)
        file.write_bytes(response)
    evidence[name] = dict(url=url, sha256=hashlib.sha256(file.read_bytes()).hexdigest())
    if body:
        evidence[name]["query"] = json.loads(body)
    return file


def walk(categories):
    for c in categories:
        yield c
        yield from walk(c["children"] or [])


def dimensions(source, table):
    url = f"https://statistikk-data.fhi.no/api/open/v1/{source}/Table/{table}/"
    ds = json.loads(fetch(f"{source}{table}.json", url + "dimension").read_bytes())[
        "dimensions"
    ]
    return url, {
        d["code"]: {v["value"]: v["label"] for v in walk(d["categories"])} for d in ds
    }


def cells(d):
    keys = d["id"]
    if len(set(keys)) != len(keys) or len(d["value"]) != prod(d["size"]):
        raise ValueError("Invalid cube")
    axes = []
    for k, n in zip(keys, d["size"], strict=True):
        indices = d["dimension"][k]["category"]["index"]
        if isinstance(indices, dict):
            indices = sorted(indices, key=indices.get)
        if len(set(indices)) != n:
            raise ValueError(k)
        axes.append(indices)
    for index, value in zip(product(*axes), d["value"], strict=True):
        if type(value) in (int, float) and isfinite(value):
            yield dict(zip(keys, index)), value


def query(url, ds, **filters):
    chosen = {k: filters.get(k, list(v)) for k, v in ds.items()}
    chosen["AAR"] = [y for y in ds["AAR"] if int(y) <= end]
    request = dict(
        dimensions=[dict(code=k, filter="item", values=v) for k, v in chosen.items()],
        response=dict(format="json-stat2", maxRowCount=20000),
    )
    body = json.dumps(request).encode()
    key = url.split("/")[-2] + "-" + hashlib.sha256(body).hexdigest()[:12] + ".json"
    d = json.loads(fetch(key, url + "data", body).read_bytes())
    if set(d["id"]) != set(ds):
        raise ValueError(key)
    for k, v in chosen.items():
        if set(d["dimension"][k]["category"]["index"]) != set(v):
            raise ValueError((k, d["size"]))
    return cells(d)


def kpr(towns):
    url, ds = dimensions("kpr", 634)
    geo = {x[:4]: x for x in ds["Sted"] if re.match(r"\d{4} ", x)}
    lookup = {
        (r["code"], y): key
        for key, m in towns.items()
        for y, r in m["series"].items()
        if y in ds["AAR"]
    }
    places = sorted({geo[k] for k, y in lookup if k in geo})
    fields = ds["tjtjentypeNavn"]
    assert len(ds["MEASURE_TYPE"]) == 1
    rows = {k: {} for k in towns}
    for i in range(0, len(places), 60):
        print("KPR", i, len(places), flush=True)
        for cell, value in query(url, ds, Sted=places[i : i + 60]):
            y = cell["AAR"]
            key = lookup.get((cell["Sted"][:4], y))
            if key:
                rows[key].setdefault(y, {})[cell["tjtjentypeNavn"]] = value
    return rows, fields


def npr():
    rows = {}
    fields = {}
    for table, area in [
        (517, "Somatikk"),
        (464, "Psykisk helsevern for barn og unge"),
        (518, "Psykisk helsevern for voksne"),
        (520, "Rusbehandling"),
    ]:
        url, ds = dimensions("npr", table)
        print("NPR", table, flush=True)
        assert len(ds["TJENESTEOMRADE"]) == 1 and ds["PERIODE"]["3"] == "hele året"
        for actor, name in ds["AKTOR"].items():
            for metric, label in ds["MEASURE_TYPE"].items():
                fields[f"{table}_{actor}_{metric}"] = [
                    f"{area} · {label} · {name}",
                    label.removeprefix("Antall "),
                    url + "metadata",
                ]
        for cell, value in query(url, ds, PERIODE=["3"]):
            key = f"{table}_{cell['AKTOR']}_{cell['MEASURE_TYPE']}"
            rows.setdefault(cell["BOSTED"], {}).setdefault(cell["AAR"], {})[key] = value
    return rows, fields, ds["BOSTED"]


def gross(row, group):
    if group == "FGK9":
        return row["gross"]
    if isinstance(group, int):
        return row["sectors"][group][0]
    parts = row["parts"]
    if group == "254":
        if parts[7] is not None:
            return parts[7]
        return None if None in parts[8:10] else sum(parts[8:10])
    return parts[{"232": 0, "234": 2, "241": 3, "253": 4}[group]]


def municipal_costs(towns, groups):
    cpi = read("core")["cpi"]
    return {
        k: {
            y: {
                str(g): round(v * 1000 * cpi[15] / cpi[int(y) - 2010])
                for g in groups
                if (v := gross(row, g)) is not None
            }
            for y, row in m["series"].items()
        }
        for k, m in towns.items()
    }


def kostra(towns):
    groups = json.loads(
        subprocess.check_output(
            ["node", "-p", 'JSON.stringify(require("./services.js"))'], cwd=root
        )
    )
    readers = {}
    tables = {}
    for table, selection in services.fields.items():
        d = services.source(table, fetch)
        for key, field in selection.items():
            for name, visit in (
                services.visits if table == "11993" else {key: None}
            ).items():
                readers[name] = services.series(d, field, visit)
                tables[name] = table
    fields = {}
    for group, title, note, items in groups:
        for key, label, unit, digits, *boundary in items:
            fields[key] = [
                title + " · " + label,
                unit or "se måltall",
                f"https://www.ssb.no/statbank/table/{tables[key]}/",
                str(group),
                title,
                note,
                boundary,
            ]
    assert set(fields) == set(readers)
    rows = {
        key: {
            y: {
                field: value
                for field, reader in readers.items()
                if (value := reader(row, y)) is not None
            }
            for y, row in m["series"].items()
        }
        for key, m in towns.items()
    }
    return rows, fields, municipal_costs(towns, [g[0] for g in groups])


def agencies(fn, first):
    entities = read("audit")["entities"]
    out = {k: dict(metrics=[]) for k in entities}
    fn(
        out,
        first,
        end,
        fetch,
        **({"historical": True} if fn == results.ministries else {}),
    )
    rows, fields, names = {}, {}, {}
    for k, e in out.items():
        if not e["metrics"]:
            continue
        names[k] = entities[k]["name"]
        rows[k] = {}
        for m in e["metrics"]:
            field = hashlib.sha256(m["name"].encode()).hexdigest()[:8]
            fields[field] = [
                m["name"],
                m["unit"],
                m["src"],
                "drift",
                "Drift i hele virksomheten",
                e["note"],
            ]
            for y, value in m["values"].items():
                rows[k].setdefault(y, {})[field] = value
    return rows, fields, names


def compact(d):
    return json.dumps(d, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def pack(d):
    return base64.b64encode(gzip.compress(compact(d).encode(), mtime=0)).decode()


def build():
    towns = read("municipal")
    names = {k: m["name"] for k, m in towns.items()}
    catalog = {}
    files = {}

    def add(
        key, title, scope, rows, fields, names, costs=None, preferred=None, note=""
    ):
        years = sorted({y for series in rows.values() for y, r in series.items() if r})
        counts = {
            f: sum(f in r for series in rows.values() for r in series.values())
            for f in fields
        }
        assert len(years) > 1 and min(counts.values()) > 0, (key, counts)
        data = pack(dict(rows=rows, fields=fields, names=names, costs=costs))
        parts = []
        version = hashlib.sha256(data.encode()).hexdigest()[:16]
        for i in range(0, len(data), 320000):
            part = key + str(i // 320000)
            files[part + ".js"] = (
                f'window.historyParts["{version}-{part}"]="{data[i:i+320000]}";\n'
            )
            parts.append(part)
        catalog[key] = dict(
            title=title,
            scope=scope,
            first=years[0],
            last=years[-1],
            preferred=preferred or next(iter(fields)),
            note=note,
            parts=parts,
            version=version,
            entities=list(names) if scope == "Virksomhet" else [],
            observations=sum(counts.values()),
            indicators=len(fields),
        )
        print(
            key,
            len(names),
            len(fields),
            sum(counts.values()),
            years[0],
            years[-1],
            len(data),
        )

    rows, fields = kpr(towns)
    add(
        "kpr",
        "FHI · kommunal omsorg",
        "Kommune",
        rows,
        {
            k: [
                v,
                "brukere",
                "https://statistikk-data.fhi.no/api/open/v1/kpr/Table/634/metadata",
                "FGK9",
                "Helse og omsorg samlet",
            ]
            for k, v in fields.items()
        },
        names,
        municipal_costs(towns, ["FGK9"]),
        "Tj_15",
        "Hver person telles én gang per tjeneste i året. Samme person kan få flere tjenester. Brukertall viser omfang, ikke timer eller kvalitet. Utsira rapporterer sammen med Karmøy.",
    )
    rows, fields, costs = kostra(towns)
    add(
        "ssb",
        "SSB · KOSTRA",
        "Kommune",
        rows,
        fields,
        names,
        costs,
        "12209_11",
        "Brutto driftsutgifter gjelder hele det angitte området. Endringer i registrering i IPLOS i 2019 kan påvirke omsorgstall.",
    )
    add(
        "npr",
        "FHI · spesialisthelsetjenester",
        "Bosted",
        *npr(),
        preferred="517_1_ANT_PAS",
        note="Helår etter pasientens bosted. Aktørgruppene overlapper. Bostedsregion kan ikke kobles direkte til ett helseforetaks utgifter. Aktivitet måler verken ventetid eller behandlingskvalitet.",
    )
    add(
        "dbh",
        "HK-dir · universiteter og høgskoler",
        "Virksomhet",
        *agencies(results.university, 2011),
        note="DBH, tabell 750. Institusjonsendringer kan påvirke sammenlignbarheten.",
    )
    add(
        "sf",
        "Statsforvalteren · byggesaksklager",
        "Virksomhet",
        *agencies(results.counties, 2019),
        note="Tabell 257. Navn og geografisk ansvar kan ha endret seg.",
    )
    add(
        "st",
        "Stortinget · skriftlige spørsmål",
        "Virksomhet",
        *agencies(results.ministries, 2010),
        note="Historiske statsrådsporteføljer er gruppert. Endret ansvarsfordeling og statsrådsskifter kan gi brudd i serien.",
    )
    files["sources.json"] = (
        compact(dict(checked=date.today().isoformat(), inputs=evidence)) + "\n"
    )
    files["catalog.js"] = "window.serviceCatalog=" + compact(catalog) + ";\n"
    output.mkdir(exist_ok=True)
    for name, data in files.items():
        (output / name).write_text(data)
    for path in output.glob("*.js"):
        if path.name not in files:
            path.unlink()


if __name__ == "__main__":
    build()
