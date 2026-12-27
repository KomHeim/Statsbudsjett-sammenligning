"""Reviewed extraction rules for public targets, outcomes and project settlements."""

from flows import cache, call, read, digest, write
import subprocess, re, sys

road = "971032081"
tax = "974761076"
police = "915429785"
nav = "889640782"
urls = {
    "letter": "https://www.regjeringen.no/contentassets/83ba0d352f484043bfaaa950624adb5c/statsbudsjettet-2025-tildelingsbrev-til-statens-vegvesen2463243.pdf",
    "rr": "https://www.riksrevisjonen.no/globalassets/rapporter/no-2023-2024/digitalisering-i-politiet.pdf",
}


def projects(page):
    # Parse indexed figures and the reported difference separately (rounded millions).
    row = re.compile(
        r"^\s*\d[A-Z]\s+(.*?)\s*(\d{1,2} \d{3}|\d{3})\s{2,}(\d{1,2} \d{3}|\d{3})\s+(\d\d\.\d\d\.\d{4})\s+(-?\s*\d[ \d]*?)\s{2,}(-?\s*\d+,\d)\s*$",
        re.M,
    )
    out = []
    wrapped = iter(
        [
            "E39 Kristianborg–Bergen sentrum, Sykkelstamveg Bergen, delstrekning 5",
            "E6 Hålogalandsbrua inkl. tilførselsveger og rassikring E10 Trældal–Leirvika",
        ]
    )
    for name, plan, result, date, diff, percent in row.findall(page):
        if not name.strip():
            name = next(wrapped)
            if name.split()[1] not in page:
                raise ValueError("Project label moved")
        a, b, d, p = [
            float(x.replace(" ", "").replace(",", "."))
            for x in (plan, result, diff, percent)
        ]
        if abs(b - a - d) > 1 or abs(p - 100 * d / a) > 0.2:
            raise ValueError(name)
        out.append(
            dict(
                org=road,
                key=road,
                page=146,
                name=name.strip(),
                plan=a,
                result=b,
                delta=d,
                percent=p,
                date=date,
                unit="mill. kr",
                kind="project",
            )
        )
    if len(out) != 18 or len({r["name"] for r in out}) != 18:
        raise ValueError(str(out)[:500] + str(len(out)))
    return out


def build(refresh=False):
    result = read("result")
    for k in (road, nav, police, tax):
        urls[k] = list(
            dict.fromkeys(
                m["src"].split("#")[0]
                for m in result[k]["metrics"]
                if ".pdf" in m["src"].lower()
            )
        )[-1]
    sources = {}
    pages = {}
    for k, url in urls.items():
        path = cache / ("nav" if k == nav else k)
        if refresh or not path.exists():
            path.write_bytes(call(url))
        pages[k] = (
            subprocess.check_output(["pdftotext", "-q", "-layout", str(path), "-"])
            .decode()
            .split("\f")
        )
        sources[k] = [url, digest(path.read_bytes())]

    def page(k, n):
        return " ".join(pages[k][n - 1].split())

    def take(k, n, pattern):
        match = re.search(pattern, page(k, n), re.I)
        if not match:
            raise ValueError(f"Check {k} p.{n}: {pattern}")
        return [float(x.replace(" ", "").replace(",", ".")) for x in match.groups()]

    take("letter", 38, r"sum av avvik mellom sluttkostnad og styringsramme")
    rows = projects(pages[road][145])
    (total,) = take(road, 141, r"styringsrammer og sluttkostnad på ([\d ]+) mill")
    if abs(sum(r["delta"] for r in rows) - total) > len(rows) * 0.5:
        raise ValueError("Road reconciliation")

    def goal(k, n, name, plan, value, unit="%", kind="min", note="", source=None):
        rows.append(
            dict(
                org=k,
                key=source or k,
                page=n,
                name=name,
                plan=plan,
                result=value,
                unit=unit,
                kind=kind,
                note=note,
                date="2020–2022" if source else "2025",
            )
        )

    actual, limit = take(
        tax,
        20,
        r"næringsdrivende personer.{0,400}?Totalt ble (\d+) prosent.{0,150}?kravet på (\d+) prosent",
    )
    goal(
        tax,
        20,
        "Skattemeldinger innen fristen · næringsdrivende personer",
        limit,
        actual,
        note="Inntektsåret 2024. Fristen omfatter innvilgede utsettelser.",
    )
    actual, limit = take(
        tax,
        20,
        r"skattemelding for selskaper.{0,450}?Totalt ble (\d+) prosent.{0,140}?målet på (\d+) prosent",
    )
    goal(
        tax,
        20,
        "Skattemeldinger innen fristen · selskaper",
        limit,
        actual,
        note="Inntektsåret 2024. Etterlevelse avhenger også av selskapene.",
    )
    goal(
        tax,
        60,
        "Sykefravær",
        *take(
            tax,
            60,
            r"målsetning om (\d+) prosent sykefravær.{0,85}?sykefraværet på ([\d,]+) prosent",
        ),
        kind="max",
    )
    goal(
        police,
        22,
        "Hasteoppdrag innen 11 minutter",
        *take(
            police,
            22,
            r"innen 11 minutter i (\d+) prosent.{0,210}?11 minutter i (\d+) prosent",
        ),
        note="Områder med over 20 000 innbyggere. Gjelder registrerte responstidsmålinger.",
    )
    ceiling, spent = take(
        nav,
        96,
        r"kostnadsramme er ([\d,]+) milliarder.{0,145}?brukt om lag (\d+) millioner",
    )
    goal(
        nav,
        96,
        "Modernisering P4 · påløpt ved utgangen av 2025",
        round(1000 * ceiling),
        spent,
        "mill. kr",
        "progress",
        "Ramme P85 i 2025-kroner og omtrentlig forbruk. Prosjektet var under gjennomføring. Sluttkostnad og realisert gevinst er uavklart.",
    )
    x, y = take(
        "rr", 109, r"Gevinster i form av - (\d+) mill. kroner ([\d,]+) mill. kroner"
    )
    for k, v in [(tax, x), (nav, y)]:
        goal(
            k,
            109,
            "Digitalisering · rapporterte budsjettkutt",
            None,
            v,
            "mill. kr",
            "benefit",
            "Riksrevisjonen, tabell 7. Opprinnelig mål mangler i tabellen. "
            + (
                "Netto etter økte kostnader."
                if k == nav
                else "Frigjort kapasitet holdes utenfor."
            ),
            "rr",
        )
    take("rr", 109, "Politiet har ikke oppgitt tall")
    goal(
        police,
        109,
        "Digitalisering · rapporterte budsjettkutt",
        None,
        None,
        "mill. kr",
        "benefit",
        "Riksrevisjonen manglet tall fra politiet. Ingen konklusjon om faktisk gevinst.",
        "rr",
    )
    print("Delivery", len(rows), total, sum(r.get("delta", 0) for r in rows))
    write("deliveryData", dict(rows=rows, sources=sources, total=total))


if __name__ == "__main__":
    build("--refresh" in sys.argv)
