"""Exploratory KOSTRA analysis, separate from cash accounting."""

import math
from statistics import median
import numpy as np

# Fixed family. Each service measure is paired with two expenditure measures.
questions = [
    ("253", "12209_11", "Legetimer per uke per sykehjemsbeboer", "Institusjon"),
    ("253", "12293_2", "Langtidsbeboere vurdert av lege (%)", "Institusjon"),
    ("241", "12005_4", "Pasienter uten fast lege (%)", "Diagnose og behandling"),
    ("232", "nurse", "Hjemmebesøk innen 14 dager (%)", "Helsestasjon og skolehelse"),
    (
        "232",
        "school",
        "Helseundersøkelse på 1. trinn (%)",
        "Helsestasjon og skolehelse",
    ),
    ("0", "13502_5", "Barnehagelærere i grunnbemanningen (%)", "Barnehage"),
    ("1", "12255_4", "Lesing på 8. trinn, nivå 3–5 (%)", "Grunnskole"),
    ("1", "12255_5", "Regning på 8. trinn, nivå 3–5 (%)", "Grunnskole"),
]
functions = {"253": 4, "241": 3, "232": 0}


def expense(r, field, wages=False):
    if wages:
        return (
            r["wages"][functions[field]]
            if field in functions
            else r["sectors"][int(field)][2]
        )
    return (
        r["parts"][functions[field]]
        if field in functions
        else r["sectors"][int(field)][0]
    )


def ranks(x):
    _, inv, n = np.unique(x, return_inverse=True, return_counts=True)
    return (np.cumsum(n) - n / 2)[inv]


def adjust(p):
    # Benjamini–Yekutieli controls FDR under arbitrary dependence.
    m = len(p)
    order = sorted(range(m), key=lambda i: p[i], reverse=True)
    q = [1.0] * m
    prev = 1.0
    for j, i in enumerate(order):
        prev = min(prev, p[i] * m * sum(1 / n for n in range(1, m + 1)) / (m - j))
        q[i] = prev
    return q


def test(rows, seed):
    # Remove differences between population bands before estimating association.
    if len(rows) < 60:
        return None
    x, y, pop = np.array(rows).T
    group = np.digitize(pop, [5000, 20000, 50000])
    x, y = ranks(x), ranks(y)
    idx = [np.where(group == g)[0] for g in set(group)]
    for a in idx:
        x[a] -= x[a].mean()
        y[a] -= y[a].mean()
    if min(x.std(), y.std()) == 0:
        return None
    scale = np.linalg.norm(x) * np.linalg.norm(y)
    rho = float(np.sum(x * y) / scale)
    rng = np.random.default_rng(seed)
    extreme = 0
    for _ in range(20):
        scores = np.zeros(250)
        for a in idx:
            samples = rng.permuted(np.broadcast_to(y[a], (250, len(a))), axis=1)
            scores += (samples * x[a]).sum(axis=1)
        extreme += np.count_nonzero(abs(scores) >= abs(rho) * scale - 1e-8)
    # Resample paired municipalities within bands, holding rank transforms fixed.
    b = np.hstack([rng.choice(a, (1000, len(a))) for a in idx])
    xx, yy = x[b], y[b]
    xx -= xx.mean(axis=1, keepdims=True)
    yy -= yy.mean(axis=1, keepdims=True)
    ci = np.quantile(
        (xx * yy).sum(axis=1)
        / (np.linalg.norm(xx, axis=1) * np.linalg.norm(yy, axis=1)),
        [0.025, 0.975],
    )
    keep = pop >= 5000
    sens = None
    if keep.sum() >= 40 and min(x[keep].std(), y[keep].std()) > 0:
        sens = round(float(np.corrcoef(x[keep], y[keep])[0, 1]), 4)
    return dict(
        n=len(rows),
        rho=round(rho, 4),
        ci=ci.round(4).tolist(),
        p=(int(extreme) + 1) / 5001,
        sensitivity=sens,
    )


def analyze(towns, service, price):
    def measure(k, y, m):
        r = service["rows"].get(k, {}).get(str(y))
        return r[service["keys"].index(m)] if r else None

    tests = []
    family = [(w, *q) for w in (False, True) for q in questions]
    for i, (w, f, m, label, area) in enumerate(family):
        check = dict(
            wages=w,
            field=f,
            key=m,
            label=label,
            area=area,
            table=service["labels"][m][0],
        )
        for phase, start in [("discovery", 2022), ("validation", 2024)]:
            rows = []
            for k, municipality in towns.items():
                series = municipality["series"]
                data = []
                for y in [start, start + 1]:
                    r = series.get(str(y))
                    value = measure(k, y, m)
                    if (
                        not r
                        or not r["pop"]
                        or (expense(r, f, w) or 0) <= 0
                        or value is None
                    ):
                        break
                    data.append(
                        (expense(r, f, w) * price(y) / r["pop"], value, r["pop"])
                    )
                if len(data) == 2:
                    a, b = data
                    rows.append((b[0] / a[0] - 1, b[1] - a[1], a[2]))
            check[phase] = test(rows, 100 * start + i)
            check[phase + "N"] = len(rows)
        tests.append(check)
    for phase in ["discovery", "validation"]:
        qs = adjust([(r[phase] or {}).get("p", 1) for r in tests])
        for r, q in zip(tests, qs):
            if r[phase]:
                r[phase]["q"] = q
    outputs = {}
    for k, town in towns.items():
        series = {}
        for year, r in town["series"].items():
            y = int(year)
            days = measure(k, y, "12292_37")
            total = expense(r, "253")
            if (days or 0) <= 0 or (total or 0) <= 0:
                continue
            short = measure(k, y, "12292_38")
            series[year] = dict(
                code=r["code"],
                days=days,
                cost=total * 1000,
                realDay=round(total * 1000 * price(y) / days, 2),
                doctor=measure(k, y, "12209_11"),
                exam=measure(k, y, "12293_2"),
                pop=r["pop"],
                old=(
                    round(100 * r["older"] / r["pop"], 3)
                    if r["pop"] and r["older"] != None
                    else None
                ),
                short=(
                    round(100 * short / days, 3)
                    if short is not None and 0 <= short <= days
                    else None
                ),
            )
        outputs[k] = dict(name=town["name"], series=series)
    match(outputs)
    return tests, outputs


def match(towns):
    def complete(r):
        return r and r["pop"] and r["old"] != None and r["short"] != None

    pool = {
        k: t["series"].get("2025")
        for k, t in towns.items()
        if complete(t["series"].get("2025"))
    }
    for k, a in pool.items():
        dist = []
        for j, b in pool.items():
            if k == j:
                continue
            offsets = [
                abs(math.log2(a["pop"] / b["pop"])) / 1.5,
                abs(a["old"] - b["old"]) / 3,
                abs(a["short"] - b["short"]) / 15,
                abs(math.log2(a["days"] / b["days"])) / 1.5,
            ]
            if max(offsets) <= 1:
                dist.append((sum(x * x for x in offsets), j))
        ids = [j for _, j in sorted(dist)[:15]]
        if len(ids) < 5:
            continue
        values = [pool[j]["realDay"] for j in ids]
        boots = np.random.default_rng(int(k)).choice(values, (1000, len(ids)))
        bounds = np.quantile(np.median(boots, axis=1), [0.025, 0.975])
        quality = [
            j
            for j in ids
            if all(
                a[v] != None and pool[j][v] != None and pool[j][v] >= a[v]
                for v in ["doctor", "exam"]
            )
        ]
        # A descriptive local envelope, not an estimate of recoverable savings.
        frontier = (
            min(quality, key=lambda j: pool[j]["realDay"])
            if len(quality) >= 3
            else None
        )
        towns[k].update(
            peers=ids,
            median=round(median(values), 2),
            ci=bounds.round(2).tolist(),
            quality=quality,
            frontier=frontier,
        )
