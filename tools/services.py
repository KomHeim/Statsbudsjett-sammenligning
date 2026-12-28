"""Run from the raw download directory after municipal.py. Requires curl."""
import base64
import gzip
import json
from pathlib import Path
import subprocess
from pack import root, write

# Stable SSB variable codes, independent of the order of the API response.
fields = {
    "11993": {
        "11993_0": "KOSandelbarn0001",
    },
    "12209": {
        "12209_3": "KOSandelmhelseut0000",
        "12209_4": "KOSaarsvbrukerom0000",
        "12209_5": "KOShjtj80aarover0001",
        "12209_7": "KOSsykhjand80aar0000",
        "12209_8": "KOSandbrtpenerom0000",
        "12209_11": "KOSlegetimperbeb0000",
        "12209_12": "KOSandeldagakt670000",
    },
    "12292": {
        "12292_9": "KOSkjernetotalt0000",
        "12292_13": "KOSgjanttimertot0000",
        "12292_15": "KOSgjtimerhjsyk0000",
        "12292_18": "KOSdagakt67790000",
        "12292_24": "KOShjelptkjernet0000",
        "12292_37": "KOSinstoppholdsd0000",
        "12292_38": "KOSliggedogntids0000",
    },
    "12293": {
        "12293_2": "KOSandellangtidv0000",
    },
    "12005": {
        "12005_4": "KOSandelpasiente0000",
        "12005_3": "KOSantallpasient0001",
        "12005_14": "KOSkonsultlegeko0000",
        "12005_5": "KOSaapnelister0000",
    },
    "13502": {
        "13502_1": "KOSandel150000",
        "13502_4": "KOSbarnaav0000",
        "13502_5": "KOSbhglgrunnb0000",
    },
    "13632": {
        "13632_0": "Antall1",
    },
    "12255": {
        "12255_4": "KOSandles080000",
        "12255_5": "KOSandreg080000",
        "12255_6": "KOSgrstr20000",
        "12255_7": "KOSgrunnskolepoe0000",
    },
    "12280": {
        "12280_8": "KOSbehandlingsti0001",
        "12280_7": "KOSbarnmtiltuspa0000",
    },
    "14019": {
        "14019_0": "KOSsosantkliente0000",
        "14019_3": "KOSsosantmnd6120000",
    },
    "13135": {
        "13135_7": "KOSbesokbiblinnb0000",
        "13135_8": "KOSutlaaninnb0000",
        "13135_9": "KOSmusikkandelba0000",
    },
    "14304": {
        "14304_8": "KOSgjsnsakbehtid0000",
        "14304_9": "KOSgjsnsakbehtid0001",
        "14304_2": "KOSplanbehandkom0000",
        "14304_6": "KOSbyggsok12uk0000",
        "14304_7": "KOSbyggsok3uk0000",
    },
    "11816": {
        "11816_1": "KOSandelkvmedlys0000",
        "11816_3": "KOSandelutenfast0000",
        "11816_8": "KOSgstilrettelag0000",
    },
    "11791": {
        "11791_4": "KOSVREGLekkVann0000",
        "11791_3": "KOSVREGAntinnbyg0002",
    },
    "11789": {
        "11789_3": "KOSAVLOPtilknopp0000",
    },
    "12263": {
        "12263_1": "KOSandelmatgjbio0000",
    },
    "12195": {
        "12195_5": "KOSandelnyavslag0000",
        "12195_1": "KOSboligSper10000000",
        "12195_2": "KOSAndeltilgjeng0000",
    },
    "13142": {
        "13142_0": "KOSnyehustventel0000",
    },
    "11997": {
        "11997_10": "KOStilsynaobjekt0000",
        "11997_9": "KOSbygningsbrann0000",
    },
}
visits = {
    "nurse": "hjemmebesok_nyfodte",
    "midwife": "hjemmebesok_jordmor",
    "infant": "undersokt_8_leveuke",
    "school": "undersokt_1trinn",
}


def source(t, fetch=None):
    target = Path(t + ".data")
    dims = {"Region" if t == "13632" else "KOKkommuneregion0000": "*",
            "Tid": "*", "ContentsCode": "*"}
    if t == "11993":
        dims["KOKhelsekontroll0000"] = "*"
    if t == "13632":
        dims["Alder"] = "Ialt"
    if fetch or not target.exists():
        url = f"https://data.ssb.no/api/pxwebapi/v2/tables/{t}/data?lang=no&" + "&".join(
            f"valuecodes[{k}]={v}" for k, v in dims.items()
        )
        if fetch:
            d = json.loads(fetch(target.name, url).read_bytes())
            assert set(d["id"]) == set(dims) and d["value"]
            return d
        tmp = target.with_suffix(".tmp")
        subprocess.run(["curl", "-gfsSL", "--retry", "3", url, "-o", str(tmp)], check=True)
        assert json.loads(tmp.read_text())["value"]
        tmp.replace(target)
    d = json.loads(target.read_text())
    assert set(d["id"]) == set(dims)
    return d


def series(d, field, visit):
    indices = {k: v["category"]["index"] for k, v in d["dimension"].items()}
    assert field in indices["ContentsCode"]
    if visit:
        assert visit in indices["KOKhelsekontroll0000"]

    def get(row, year):
        keys = dict(KOKkommuneregion0000=row["code"], Region=row["code"], Tid=year,
                    ContentsCode=field, KOKhelsekontroll0000=visit, Alder="Ialt")
        offset = 0
        for key, size in zip(d["id"], d["size"]):
            i = indices[key].get(keys[key])
            if i is None:
                return None
            offset = offset * size + i
        return d["value"][offset]

    return get


def build():
    # Use the same historical municipality numbers and boundary cutoffs as the accounts.
    chunks = sorted((root / "data").glob("municipalData*.js"))
    encoded = "".join(p.read_text().split('"')[-2] for p in chunks)
    towns = json.loads(gzip.decompress(base64.b64decode(encoded)))
    assert len(towns) == 357
    readers, labels = {}, {}
    for table, selection in fields.items():
        d = source(table)
        for key, field in selection.items():
            items = visits if table == "11993" else {key: None}
            for name, visit in items.items():
                col = "KOKhelsekontroll0000" if visit else "ContentsCode"
                labels[name] = [table, d["dimension"][col]["category"]["label"][visit or field]]
                readers[name] = series(d, field, visit)
    rows = {
        k: {y: [read(r, y) for read in readers.values()] for y, r in m["series"].items()}
        for k, m in towns.items()
    }
    write("serviceData", dict(labels=labels, keys=list(readers), rows=rows))


if __name__ == "__main__":
    build()
