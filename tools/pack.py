from pathlib import Path
import base64, gzip, json, zipfile, csv, io
from collections import defaultdict, Counter

root = Path(__file__).resolve().parent.parent


def load(f):
    return json.loads(Path(f).read_text())


def write(name, db):
    raw = json.dumps(db, ensure_ascii=False, separators=(",", ":")).encode()
    encoded = base64.b64encode(gzip.compress(raw, compresslevel=7, mtime=0)).decode()
    for f in (root / "data").glob(name + "*.js"):
        f.unlink()
    for j, start in enumerate(range(0, len(encoded), 340000)):
        (root / "data" / f"{name}{j:02}.js").write_text(
            f'window.{name}=(window.{name}||"")+"'
            + encoded[start : start + 340000]
            + '";\n'
        )
    print(name, len(encoded))


def core(c):
    return c % 100 < 90 and c // 100 not in [
        2440,
        2442,
        2800,
        5440,
        5507,
        5508,
        5509,
        5685,
        5800,
    ]


def build():
    data = {}

    def row(c, y):
        return data.setdefault(int(c), {}).setdefault(int(y), {})

    for y, chapters in load("allbud.json").items():
        balance = 0
        for chap, (title, posts) in chapters.items():
            for p, (name, v) in posts.items():
                code = int(chap) * 100 + int(p)
                row(code, y).update(c=title, n=name, b=v)
                if core(code):
                    balance += v * (1 if code < 300000 else -1)
        assert balance == row(580050, y)["b"]
    for y, posts in load("acc.json").items():
        for code, (title, name, f, r, t, u, a) in posts.items():
            d = row(code, y)
            d.setdefault("c", title)
            d.setdefault("n", name)
            d.update(f=f * 1000, r=r * 1000, t=t * 1000, u=u * 1000, a=a * 1000)
    arts = {}
    for path in sorted(Path("inputs").glob("*.zip")):
        z = zipfile.ZipFile(path)
        f = io.TextIOWrapper(z.open(z.namelist()[0]), encoding="latin1")
        rows = defaultdict(lambda: [None, None, Counter(), Counter()])
        periods = set()
        for r in csv.reader(f, delimiter=";"):
            if not r[0].isdigit():
                continue
            y = int(r[0])
            periods.add(r[1])
            if not r[12].isdigit() or len(r[12]) != 6:
                continue
            code = int(r[12])
            amt = round(float(r[-1].replace(",", ".")) * 100) * (
                -1 if code >= 300000 else 1
            )
            g = rows[code]
            g[0] = r[11]
            g[1] = r[13]
            g[2][r[24]] += amt
            g[3][r[19] + " " + r[20]] += amt
        print(y, len(rows), max(periods), flush=True)
        assert max(periods) == str(y) + ("10" if y == 2026 else "12")
        arts[y] = {}
        for code, (title, name, org, art) in rows.items():
            total = sum(org.values())
            assert total == sum(art.values())
            if y == 2026:
                d = row(code, y)
                d.setdefault("c", title)
                d.setdefault("n", name)
                d["partial"] = total / 100
            else:
                assert (
                    abs(data.get(code, {}).get(y, {}).get("r", 0) - total / 100) <= 1000
                )
            if any(org.values()) or any(art.values()):
                arts[y][code] = [
                    {k: n / 100 for k, n in v.items() if n} for v in [org, art]
                ]
    assert sorted(arts) == list(range(2014, 2027))
    print(len(data), sum(map(len, data.values())))
    write(
        "coreData",
        dict(
            posts=data,
            arts=arts,
            context=load(root / "tools/context.json"),
            sources=load(root / "tools/sources.json"),
            cpi=[
                66.9,
                67.7,
                68.2,
                69.6,
                71.1,
                72.6,
                75.2,
                76.6,
                78.7,
                80.4,
                81.5,
                84.3,
                89.2,
                94.1,
                97.1,
                100,
                103.2,
                106.0896,
            ],
        ),
    )


if __name__ == "__main__":
    build()
