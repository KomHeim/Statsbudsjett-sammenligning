"""Descriptive screening, cross-model stability and two-way fixed effects."""

import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from statistics import median
from audit_data import read
from pack import write
from audit import continuous as comparable


def continuous(window):
    return all(
        v and v.get("complete") and v.get("basis") == "cash" and v.get("real", 0) > 0
        for v in window
    ) and comparable(window)


def panel(pairs):
    # Balanced panel. Resample complete organizations so time dependence is preserved.
    v = np.log(np.asarray(pairs, dtype=float))
    if len(v) < 20 or not np.isfinite(v).all():
        raise ValueError("Insufficient paired histories")

    def slope(x):
        z = (
            x
            - x.mean(0, keepdims=True)
            - x.mean(1, keepdims=True)
            + x.mean((0, 1), keepdims=True)
        )
        den = np.sum(z[:, :, 0] ** 2)
        if den < 1e-10:
            raise ValueError("No within variation")
        return float(np.sum(z[:, :, 0] * z[:, :, 1]) / den)

    rng = np.random.default_rng(42)
    b = [slope(v[rng.integers(len(v), size=len(v))]) for _ in range(999)]
    return dict(
        n=len(v),
        beta=slope(v),
        interval=np.quantile(b, [0.025, 0.975]).tolist(),
        early=slope(v[:, :-2]),
        late=slope(v[:, -2:]),
    )


def ranks(x):
    return [round(100 * float(np.mean(x <= a)), 2) for a in x]


def detect(rows):
    x = np.array([r["features"] for r in rows])
    if len(x) < 40 or not np.isfinite(x).all():
        raise ValueError("Sparse sample")
    center = np.median(x, axis=0)
    scale = np.median(abs(x - center), axis=0)
    if np.min(scale) <= 0:
        raise ValueError("No robust dispersion")
    z = (x - center) * 0.67448975 / scale
    forest = IsolationForest(n_estimators=300, random_state=42, n_jobs=1).fit(z)
    scores = [ranks(-forest.score_samples(z))]
    for n in (10, 20):
        model = LocalOutlierFactor(n_neighbors=n).fit(z)
        scores.append(ranks(-model.negative_outlier_factor_))
    for i, r in enumerate(rows):
        r["rank"] = [s[i] for s in scores]
        r["robust"] = np.round(z[i], 2).tolist()
        r["signal"] = min(r["rank"]) >= 95
    return dict(center=center.tolist(), mad=scale.tolist())


def step(data):
    # Median-based level split. Exploratory, not an estimated cause.
    before = sum(abs(x - median(data)) for x in data)
    if not before:
        return None
    options = []
    for i in range(3, len(data) - 2):
        a, b = data[:i], data[i:]
        err = sum(abs(x - median(a)) for x in a) + sum(abs(x - median(b)) for x in b)
        options.append((1 - err / before, i, median(a), median(b)))
    if not options:
        return None
    fit, i, a, b = max(options)
    if fit >= 0.5 and abs(b / a - 1) >= 0.15:
        return [2016 + i, a, b, fit * 100]


def build():
    a = read("audit")
    staff = read("staff")["org"]
    municipal = read("municipal")
    cpi = read("core")["cpi"]
    state = []
    towns = []
    paired = []
    shifts = []
    for k, e in sorted(a["entities"].items()):
        if e.get("warning"):
            continue
        series = staff.get(k, {}).get("series", {})

        def span(start):
            return [e["years"].get(str(y)) for y in range(start, 2026)]

        def valid(start):
            window = span(start)
            codes = {series.get(str(y), {}).get("id") for y in range(start, 2026)}
            return (
                continuous(window)
                and len(codes) == 1
                and None not in codes
                and all(
                    (v.get("staff") or 0) > 0
                    and v["real"] > 0
                    and v.get("consult", -1) >= 0
                    for v in window
                )
            )

        if continuous(span(2016)):
            v = [x["real"] for x in span(2016)]
            change = step(v)
            if change:
                shifts.append(dict(key=k, name=e["name"], change=change, values=v))

        def costs(y):
            return round(e["years"][str(y)]["consult"] * 100 / cpi[y - 2010])

        if valid(2019) and min(costs(y) for y in range(2019, 2026)) > 0:
            paired.append(
                dict(
                    key=k,
                    values=[
                        [costs(y), e["years"][str(y)]["staff"]]
                        for y in range(2019, 2026)
                    ],
                )
            )
        if not valid(2023):
            continue
        years = []
        for y in range(2023, 2026):
            t = series[str(y)]
            v = e["years"][str(y)]
            if (
                (t.get("people") or 0) < 50
                or t.get("leaders") is None
                or not 0 <= t["leaders"] <= t["people"]
            ):
                break
            years.append(
                [
                    v["real"],
                    costs(y),
                    v["staff"],
                    t["people"],
                    t["leaders"],
                    100 * t["leaders"] / t["people"],
                    v["share"],
                ]
            )
        if len(years) != 3:
            continue
        x, _, z = years
        flags = []
        if z[5] - x[5] >= 1 and z[4] - x[4] >= 3:
            flags.append("leaders")
        if z[1] - x[1] >= 1e6 and z[1] >= 1.2 * x[1] and z[2] >= 1.05 * x[2]:
            flags.append("dual")
        outputs = [m for m in e.get("outputs", []) if m["z"] < 0.95 * m["x"]]
        if outputs and len(outputs) == len(e["outputs"]) and e["growth"] >= 0:
            flags.append("volume")
        features = [
            100 * (z[0] / x[0] - 1),
            100 * (z[2] / x[2] - 1),
            z[5] - x[5],
            z[6] - x[6],
        ]
        state.append(
            dict(key=k, name=e["name"], years=years, flags=flags, features=features)
        )
    for k, t in municipal.items():
        window = [t["series"].get(str(y)) for y in (2024, 2025)]
        if any(not v or v["agency"] is None or not v["pop"] for v in window):
            continue
        x, z = [
            round(v["agency"] * 100 / cpi[y - 2010])
            for v, y in zip(window, (2024, 2025))
        ]
        towns.append(
            dict(
                key=k,
                name=t["name"],
                previous=x,
                now=z,
                per=z / window[-1]["pop"],
                flag=z - x >= 1e6 and z >= 1.2 * x,
            )
        )
    params = detect(state)
    fit = panel([r["values"] for r in paired])
    print(len(state), sum(x["signal"] for x in state), len(towns), len(shifts), fit)
    write(
        "patternData",
        dict(
            state=state,
            towns=towns,
            shifts=shifts,
            fit=fit,
            params=params,
            paired=paired,
        ),
    )


if __name__ == "__main__":
    build()
