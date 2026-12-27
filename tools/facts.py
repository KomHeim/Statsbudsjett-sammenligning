"""Create an optional, normalized analytical table. Amounts are in NOK, not thousands."""

import csv, gzip
from audit_data import cache, read


def export():
    audit, core, result = map(read, ["audit", "core", "result"])
    with gzip.open(cache / "facts.csv.gz", "wt", encoding="utf8") as out:
        w = csv.writer(out)
        w.writerow(
            "version updated entity_id org_no level geography ministry chapter post account function year month measure basis value unit real_2025 quality source".split()
        )

        def fact(
            k,
            y,
            field,
            value,
            basis,
            src,
            level="state",
            geo="",
            dept="",
            post="",
            account="",
            function="",
            m="",
            unit="NOK",
            quality="reported",
        ):
            if value is None:
                return
            real = (
                round(value * 100 / core["cpi"][int(y) - 2010], 2)
                if unit == "NOK"
                else ""
            )
            contact = audit["contacts"].get(k.removeprefix("K-"))
            w.writerow(
                [
                    audit["version"],
                    audit["updated"],
                    k,
                    contact[0] if contact else (k if len(k) == 9 else ""),
                    level,
                    geo,
                    dept,
                    post[:-2],
                    post[-2:],
                    account,
                    function,
                    y,
                    m,
                    field,
                    basis,
                    value,
                    unit,
                    real,
                    quality,
                    src,
                ]
            )

        for k, d in audit["entities"].items():
            for y, r in d["years"].items():
                src = (
                    audit["sources"][y]["url"]
                    if r["basis"] == "cash"
                    else f"https://statsregnskapet.dfo.no/nedlasting/statsregnskapet_SRS_aar_{y}.zip"
                )
                dept = "|".join(r.get("departments", []))
                quality = "provisional" if int(y) > 2025 else "aggregated"
                fact(
                    k,
                    y,
                    "operations",
                    r["nominal"],
                    r["basis"],
                    src,
                    dept=dept,
                    quality=quality,
                )
                for month, amount in enumerate(r.get("months", []), 1):
                    fact(
                        k,
                        y,
                        "operations_month",
                        amount,
                        "cash",
                        src,
                        dept=dept,
                        quality=quality,
                        m=month,
                    )
                for p, amount in r.get("posts", {}).items():
                    fact(
                        k,
                        y,
                        "operations_post",
                        amount,
                        "cash",
                        src,
                        dept=dept,
                        quality=quality,
                        post=p if p != "0" else "",
                    )
                for a, amount in r.get("accounts", {}).items():
                    fact(
                        k,
                        y,
                        "consulting",
                        amount,
                        "cash",
                        src,
                        dept=dept,
                        quality=quality,
                        account=a,
                    )
            for measure in result[k]["metrics"]:
                for y, v in measure["values"].items():
                    fact(
                        k,
                        y,
                        measure["name"],
                        v,
                        "indicator",
                        measure["src"],
                        unit=measure["unit"],
                        quality=measure["kind"],
                    )
        for k, d in audit["towns"].items():
            for y, v in d["series"].items():
                for field, unit, table in [
                    ("cost", "NOK", "12367"),
                    ("days", "days", "12292"),
                    ("doctor", "hours", "12209"),
                    ("exam", "%", "12293"),
                ]:
                    fact(
                        "K-" + k,
                        y,
                        field,
                        v[field],
                        "KOSTRA",
                        "https://www.ssb.no/statbank/table/" + table + "/",
                        level="local",
                        geo=v["code"],
                        function="253",
                        unit=unit,
                    )
        for k, series in core["posts"].items():
            for y, row in series.items():
                for field, kind, source in [
                    ("b", "budget", y + ".pdf"),
                    ("r", "outturn", "inputs/" + y + ".html"),
                ]:
                    if field in row:
                        fact(
                            "state",
                            y,
                            kind,
                            row[field],
                            kind,
                            core["sources"][source],
                            post=k.zfill(6),
                            quality="forecast_price" if int(y) > 2025 else "reported",
                        )


if __name__ == "__main__":
    export()
