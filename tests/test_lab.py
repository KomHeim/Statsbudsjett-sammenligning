import sys, unittest, json, hashlib, base64, gzip
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from lab import root, api, compare, read, core, health
from nordic import build


def get(key):
    return json.loads((api / key).read_bytes())


class Lab(unittest.TestCase):
    def test_manifest(self):
        files = get("index.json")["files"]
        self.assertEqual(
            set(files),
            {
                p.relative_to(api).as_posix()
                for p in api.rglob("*.json")
                if p != api / "index.json"
            },
        )
        for k, v in files.items():
            self.assertEqual(hashlib.sha256((api / k).read_bytes()).hexdigest(), v)
        packed = (root / "analyse/local.js").read_text().split('"')[1]
        offline = json.loads(gzip.decompress(base64.b64decode(packed)))
        self.assertEqual(offline["index.json"]["version"], get("index.json")["version"])
        for k, r in offline.items():
            if k != "index.json":
                self.assertEqual(r, get(k))

    def test_dea(self):
        peers = {"a": [4, 1, 0], "b": [6, 0, 1]}
        r = compare([10, 0.5, 0.5], peers, 2)
        self.assertEqual(r["ratio"], 0.5)
        self.assertEqual(r["weights"], dict(a=0.5, b=0.5))
        self.assertEqual(r["failed"], 2)
        self.assertEqual(compare([10, 2, 1], peers, 2)["reason"], "outside")
        self.assertEqual(compare(None, peers, 1)["reason"], "missing")
        self.assertEqual(compare([10, 1, 1], peers, 3)["reason"], "few")
        self.assertEqual(compare([1, 0.5, 0.5], peers, 2)["ratio"], 1)

    def test_peers(self):
        ids = get("kommuner/index.json")
        self.assertEqual(len(ids), 357)
        for uni, group in [(False, ids), (True, get("universiteter.json"))]:
            for k in group:
                doc = group[k] if uni else get(f"kommuner/{k}/2025.json")
                m = doc["model"]
                if m.get("reason"):
                    continue
                self.assertTrue(0 < m["ratio"] <= m["high"] <= 1)
                self.assertNotIn(k, m["weights"])
                self.assertAlmostEqual(sum(m["weights"].values()), 1, 6)

                def peer(i):
                    return group[i]["values"] if uni else health(doc["peers"][i])

                target = doc["values"] if uni else health(doc["series"]["2025"])
                vector = [
                    sum(w * peer(i)[j] for i, w in m["weights"].items())
                    for j in range(3)
                ]
                self.assertAlmostEqual(
                    vector[0], m["reference"], delta=max(0.02, vector[0] * 1e-7)
                )
                self.assertTrue(
                    all(
                        vector[i] + 1e-5 * max(1, target[i]) >= target[i]
                        for i in [1, 2]
                    )
                )
                self.assertAlmostEqual(m["ratio"], min(vector[0] / target[0], 1), 6)

    def test_scenarios(self):
        s = get("scenario.json")
        self.assertGreater(s["fte"], 0)
        seen = set()
        for field, total in s["values"].items():
            lines = get("grunnlag/" + field + ".json")
            self.assertAlmostEqual(sum(x[2] for x in lines), total, delta=1)
            for id, _, v in lines:
                self.assertNotIn(id, seen)
                seen.add(id)
                if field != "wage":
                    p = int(id.split("/")[0][-2:])
                    self.assertIn(
                        p,
                        {
                            "investment": range(30, 50),
                            "municipal": range(60, 70),
                            "transfer": range(70, 90),
                            "purchase": range(30),
                            "consult": range(30),
                        }[field],
                    )
        d = get("historikk.json")
        self.assertEqual(d["care"][0][1], d["care"][0][2])
        self.assertTrue(all(0 < ref <= obs for _, obs, ref in d["frontier"]))
        a = read("core")
        for y, amount, n in d["operations"]:
            rows = get(f"statsregnskap/{y}.json")["posts"]
            cost = sum(
                t["r"]
                for k, t in rows.items()
                if int(k) < 300000 and int(k) % 100 < 30 and core(int(k))
            )
            self.assertAlmostEqual(cost * 100 / a["cpi"][y - 2010], amount, delta=1)

    def test_nordic(self):
        d = get("norden.json")
        self.assertEqual(json.loads(json.dumps(build())), d)
        for r in d["series"][str(d["latest"])].values():
            t = r["areas"]
            self.assertAlmostEqual(
                sum(t["GF%02d" % i]["percent"] for i in range(1, 11)),
                t["TOTAL"]["percent"],
                delta=0.6,
            )
            self.assertGreater(t["TOTAL"]["pps"], 0)


if __name__ == "__main__":
    unittest.main()
