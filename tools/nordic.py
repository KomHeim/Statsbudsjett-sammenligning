"""Convert Eurostat JSON-stat observations. Keep status codes and original snapshots."""

from pathlib import Path
import json, gzip, subprocess, hashlib, time

root = Path(__file__).resolve().parents[1]
src = root / "tools/eurostat.json.gz"
queries = {
    "gov_10a_exp": "na_item=TE&sector=S13",
    "nama_10_gdp": "na_item=B1GQ",
    "nama_10_pe": "na_item=POP_NC&unit=THS_PER",
    "demo_pjanind": "indic_de=PC_Y65_MAX",
    "nama_10_a64": "na_item=D11&unit=CP_MNAC&nace_r2=O",
    "nama_10_a64_e": "nace_r2=O&na_item=SAL_DC&unit=THS_PER",
    "hlth_silc_08": "sex=T&age=Y_GE16",
    "educ_uoe_perp04": "isced11=ED1",
    "crim_off_cat": "unit=P_HTHAB&iccs=ICCS0101",
}
countries = ["NO", "SE", "DK", "FI"]
functions = ["TOTAL"] + ["GF%02d" % i for i in range(1, 11)] + ["GF0301", "GF0405"]


def url(k):
    return f"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{k}?lang=en&geo=NO&geo=FI&geo=DK&geo=SE&sinceTimePeriod=2000&{queries[k]}"


def download(local=False):
    docs = {}
    for k in queries:
        if local:
            raw = (root / ".cache/eu" / k).read_bytes()
        else:
            raw = subprocess.check_output(
                ["curl", "-fsSL", "--retry", "3", "--max-time", "80", url(k)]
            )
            time.sleep(0.5)
        d = json.loads(raw)
        if not d.get("value") or set(d["dimension"]["geo"]["category"]["index"]) != set(
            countries
        ):
            raise ValueError(k)
        docs[k] = d
    return docs


def cell(d, **coords):
    index = 0
    for key, size in zip(d["id"], d["size"]):
        positions = d["dimension"][key]["category"]["index"]
        if key not in coords and size != 1:
            raise ValueError(key)
        pos = positions.get(str(coords[key])) if key in coords else 0
        if pos is None:
            return None, ""
        index = index * size + pos
    return d["value"].get(str(index)), d.get("status", {}).get(str(index), "")


def build(refresh=False, local=False):
    docs = (
        download(local)
        if refresh or local
        else json.loads(gzip.decompress(src.read_bytes()))
    )
    data = {}
    for y in range(2000, 2026):
        period = data[y] = {}
        for country in countries:
            flags = {}

            def value(k, label, **args):
                n, status = cell(docs[k], geo=country, time=y, **args)
                if status:
                    flags[label] = status
                return n

            pop = value("nama_10_pe", "population")
            gdp = value("nama_10_gdp", "gdp", unit="CP_MNAC")
            pps = value("nama_10_gdp", "ppsGDP", unit="CP_MPPS_EU27_2020")
            wage = value("nama_10_a64", "wage")
            jobs = value("nama_10_a64_e", "employees")
            person = 1000 * pps / gdp / pop if gdp and pps and pop else None
            out = {}
            for code in functions:
                total = value("gov_10a_exp", code, cofog99=code, unit="MIO_NAC")
                share = value(
                    "gov_10a_exp", code + "Percent", cofog99=code, unit="PC_GDP"
                )
                if total is None:
                    continue
                out[code] = dict(
                    million=total,
                    percent=share,
                    pps=round(total * person, 2) if person else None,
                )
            period[country] = dict(
                areas=out,
                population=round(pop * 1000) if pop else None,
                seniors=value("demo_pjanind", "seniors"),
                waiting=value(
                    "hlth_silc_08", "waiting", reason="WLIST", quant_inc="TOTAL"
                ),
                pupils=value("educ_uoe_perp04", "pupils"),
                homicide=value("crim_off_cat", "homicide"),
                administration=round(jobs * 1000 / pop, 2) if jobs and pop else None,
                pay=(
                    round(wage * 1000 * pps / (jobs * gdp))
                    if wage and pps and jobs and gdp
                    else None
                ),
                flags=flags,
            )
    latest = max(
        y
        for y, r in data.items()
        if all(r[c]["areas"].get("TOTAL", {}).get("pps") for c in countries)
    )
    if latest < 2023:
        raise ValueError("Lost Nordic coverage")
    if refresh or local:
        raw = json.dumps(docs, sort_keys=True, separators=(",", ":")).encode()
        src.write_bytes(gzip.compress(raw, mtime=0))
    return dict(
        latest=latest,
        series=data,
        sha256=hashlib.sha256(src.read_bytes()).hexdigest(),
        sources={k: [url(k), d["updated"]] for k, d in docs.items()},
    )


if __name__ == "__main__":
    import sys

    tab = build(True, "--local" in sys.argv)
    print(tab["latest"])
    for k, v in tab["series"][tab["latest"]].items():
        print(
            k,
            {f: t for f, t in v.items() if f not in ("flags", "areas")},
            v["areas"]["TOTAL"],
            v["areas"]["GF07"],
        )
