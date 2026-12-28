import re, json


def tidy(s):
    return re.sub(
        r"(\w)- (?!og\b|eller\b)([a-zæøå])",
        r"\1\2",
        " ".join(re.sub(r"\.{2,}", " ", s).split()),
    ).strip(": ")


def parse(y, spring_text=None):
    spring = spring_text is not None
    s = spring_text if spring else open(str(y) + ".txt").read()
    s = s[s.index("H.M. Kongen og H.M. Dronningen") - 22 :]
    s = s[: s.index("Totale inntekter") + 200].replace(
        "153 4000 000 000", "153 400 000 000"
    )
    s = s[s.find("1 ") :]
    lines = s.splitlines()
    for i, l in enumerate(lines):
        if re.fullmatch(" *[0-9]+ *", l) and y == 2026 and not spring:
            lines[i - 1] = l + " " + lines[i - 1].lstrip()
            lines[i] = ""
    out = {}
    k = p = None
    total = 0

    def check():
        if k:
            assert (
                out[k][1]
                and total == sum(x[1] for x in out[k][1].values())
                and p is None
            ), (y, k, p)

    for i, l in enumerate(lines):
        if (
            not l.strip()
            or "Statsbudsjettet" in l
            or "Kap." in l
            and "Post" in l
            or len(l) - len(l.lstrip()) > 25
            and p == None
        ):
            continue
        if "Totale inntekter" in l:
            break
        if y == 2027 or spring:
            l = re.sub(r"^( +\d{1,2})(?=[A-Z])", r"\1 ", l)
        if y == 2014 or (k == 5440 and y <= 2015):
            l = re.sub(r"(\d 000) (?=\d{3} \d{3} \d{3} 000$)", r"\1  ", l)
            if y == 2014:
                l = re.sub(r"(\d 000) (?=\d{3} \d{3} 000 000$)", r"\1  ", l)
        m = re.match("^( *)([0-9]+) +(.+)", l)
        if m and (
            len(m[1]) < 6
            and (len(m[2]) >= 3 or k == None or k < 100)
            or m[2] == "2"
            and k == 1
            and len(m[1]) == 7
        ):
            check()
            k = int(m[2])
            p = None
            total = 0
            assert k not in out
            out[k] = [tidy(m[3]), {}]
            continue
        if k == None:
            continue
        c, posts = out[k]
        if m and p == None and len(m[1]) <= 13:
            p = int(m[2])
            name = ""
            l = m[3]
        if p == None:
            if not posts:
                out[k][0] = tidy(c + " " + l)
            continue
        nums = [
            v
            for v in re.finditer(
                r"(?<!\d)[-–−]?\d{1,3}(?: \d{3})+(?!\d)|(?<= )0(?=  |$)", l
            )
            if v.start() > 50
        ]
        if p == 24 and k >= 2400 and re.search(r"Driftsresultat", name):
            nums = nums[1:]
        else:
            name = tidy(name + " " + l[: nums[0].start() if nums else None])
        if nums:
            amounts = [
                int(m[0].replace(" ", "").replace("–", "-").replace("−", "-"))
                for m in nums
            ]
            assert p not in posts
            posts[p] = [name, amounts[0]]
            p = None
            if len(nums) > 1:
                total = amounts[1]
    check()
    target = int(re.search(r"Totale utgifter.*?(\d[ \d]+)", s)[1].replace(" ", ""))
    income = (
        int(re.search(r"Totale inntekter.*?(\d[ \d]+)", s)[1].replace(" ", ""))
        if spring
        else target
    )
    assert all(
        sum(v[1] for k, x in out.items() if (k < 3000) == side for v in x[1].values())
        == (target if side else income)
        for side in (True, False)
    )
    print(y, target)
    return out


if __name__ == "__main__":
    json.dump(
        {y: parse(y) for y in range(2010, 2028)},
        open("allbud.json", "w"),
        ensure_ascii=False,
    )
