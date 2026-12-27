import re, html, json


def clean(t):
    return " ".join(html.unescape(re.sub("<[^>]+>", "", t)).replace("\xad", "").split())


def table(y):
    s = open(f"inputs/{y}.html").read()
    for t in re.findall(r"<tr\b[^>]*>(.*?)</tr>", s, re.S):
        cells = [clean(c) for c in re.findall(r"<t[dh]\b[^>]*>(.*?)</t[dh]>", t, re.S)]
        if cells:
            yield cells


def num(s):
    return int(s.replace(" ", "").replace("−", "-").replace("–", "0") or "0")


def parse(y):
    out = {}
    totals = []
    pending = None
    chap = {}
    for l in table(y):
        if len(l) < 3:
            continue
        k, p, n, *data = l
        if k.isdigit() and len(k) == 4:
            c = int(k)
            title = n.strip(": ")
            pending = None
        if n.lower() in ("sum utgifter", "sum inntekter"):
            totals.append(num(data[3 if len(data) == 6 else 1]))
            if len(totals) == 2:
                break
        if n.lower().startswith("sum kap") and len(data) >= 3:
            chap[c] = num(data[3 if c < 3000 else 1])
        if n.lower().startswith("sum "):
            continue
        if p.isdigit():
            if "driftsresultat" in n.lower() and not any(data):
                pending = p, n
                continue
        elif pending and any(data) and not re.match("^\\d", n):
            p, n = pending
            pending = None
        else:
            continue
        if c < 3000:
            b0, b, avail, r, d, carry = map(num, data)
        else:
            b, r, d = map(num, data)
            b0 = carry = 0
            avail = b
        assert 100 * c + int(p) not in out
        out[100 * c + int(p)] = [title, n, b, r, b0, carry, avail]
    diff = [
        sum(v[3] for k, v in out.items() if (k >= 300000) == i) - t
        for i, t in enumerate(totals)
    ]
    assert len(totals) == 2 and max(map(abs, diff)) <= 25
    assert all(
        abs(sum(v[3] for h, v in out.items() if h // 100 == k) - t) <= 4
        for k, t in chap.items()
    )
    print(y, len(out), diff)
    return out


if __name__ == "__main__":
    json.dump(
        {y: parse(y) for y in range(2010, 2026)},
        open("acc.json", "w"),
        ensure_ascii=False,
    )
