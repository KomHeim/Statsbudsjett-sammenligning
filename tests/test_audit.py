import sys, unittest
from pathlib import Path
from statistics import median

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from audit import continuous, raised, seasonal
from audit_data import scope, read, digest, root
from audit_stats import adjust, test as association


class Audit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.panel = read("audit")

    def test_scope(self):
        self.assertFalse(scope("982583462", "0612", 500, "Utgifter til drift"))
        self.assertTrue(scope("982583462", "2470", 500, "Utgifter til drift"))
        self.assertFalse(scope("x", "y", 670, "Overføringer til andre"))
        self.assertFalse(scope("x", "y", 472, "Utgifter til drift"))
        self.assertTrue(scope("x", "y", 673, "Utgifter til drift"))

    def test_missing_and_changes(self):
        one = {"names": ["A"], "complete": True}
        self.assertFalse(continuous([None, one]))
        self.assertFalse(continuous([one, dict(one, names=["B"])]))
        self.assertFalse(continuous([one, dict(one, complete=False)]))
        self.assertTrue(continuous([one, one]))

    def test_seasonal(self):
        self.assertFalse(seasonal([10] * 5 + [20])["alert"])
        self.assertTrue(seasonal([9, 10, 11, 10, 8, 20])["alert"])
        self.assertFalse(seasonal([9, 10, 11, 10, 8, 11])["alert"])
        self.assertTrue(raised([int(1e6 * x) for x in (100, 99, 101, 130, 122, 121)]))
        self.assertFalse(raised([int(1e6 * x) for x in (100, 99, 101, 130, 122, 110)]))

    def test_multiple_testing(self):
        a, b, c = adjust([0.04, 0.001, 1])
        self.assertAlmostEqual(a, 0.11)
        self.assertAlmostEqual(b, 0.0055)
        self.assertEqual(c, 1)
        self.assertIsNone(association([(1, i, 5000) for i in range(80)], 1))
        self.assertIsNone(association([(i, i, 5000) for i in range(59)], 1))
        self.assertAlmostEqual(
            association([(i, i, 5000) for i in range(80)], 1)["rho"], 1
        )
        for t in self.panel["tests"]:
            for key in ("discovery", "validation"):
                r = t[key]
                if r:
                    self.assertTrue(0 < r["p"] <= r["q"] <= 1 and r["n"] >= 60)

    def test_ledger_and_sources(self):
        d = self.panel
        for name, sha in d["inputs"].items():
            self.assertEqual(digest((root / "data" / name).read_bytes()), sha)
        for name, sha in d["code"].items():
            self.assertEqual(digest((root / "tools" / name).read_bytes()), sha)
        self.assertEqual(d["coverage"]["matched"], 1535)
        self.assertEqual(d["coverage"]["dec2025"], 109)
        self.assertEqual(set(d["entities"]), set(read("result")))
        for e in d["entities"].values():
            for y, r in e["years"].items():
                if "months" not in r:
                    continue
                total = sum(n for n in r["months"] if n is not None)
                self.assertAlmostEqual(total, sum(r["posts"].values()), delta=0.01)
                self.assertAlmostEqual(total, r["nominal"], delta=0.501)
                if r.get("dec") != None:
                    self.assertAlmostEqual(r["dec"], 100 * r["months"][-1] / total)
                if r.get("share") != None:
                    self.assertAlmostEqual(
                        r["share"], 100 * sum(r["accounts"].values()) / total
                    )
            if "latest" in e:
                y = d["latest"]
                prior = e["years"][str(y - 1)]["months"][: e["latest"]["months"]]
                self.assertAlmostEqual(
                    e["latest"]["previous"],
                    sum(prior) * 100 / read_cpi(y - 1),
                    delta=0.01,
                )

    def test_units(self):
        d = self.panel
        molde = d["towns"]["1506"]
        self.assertEqual(molde["series"]["2025"]["cost"], 508394000)
        self.assertEqual(molde["series"]["2025"]["days"], 102283)
        self.assertNotIn("2019", molde["series"])
        for k, t in d["towns"].items():
            if "peers" not in t:
                continue
            self.assertNotIn(k, t["peers"])
            self.assertTrue(5 <= len(set(t["peers"])) <= 15)
            self.assertAlmostEqual(
                median(d["towns"][j]["series"]["2025"]["realDay"] for j in t["peers"]),
                t["median"],
                delta=0.006,
            )
            if t["frontier"]:
                self.assertIn(t["frontier"], t["quality"])
                self.assertGreaterEqual(len(t["quality"]), 3)
                for indicator in ("doctor", "exam"):
                    self.assertGreaterEqual(
                        d["towns"][t["frontier"]]["series"]["2025"][indicator],
                        t["series"]["2025"][indicator],
                    )

    def test_events(self):
        d = self.panel
        self.assertEqual(len(d["findings"]), len({r["id"] for r in d["findings"]}))
        self.assertEqual(len(d["tests"]), 16)
        for r in d["findings"]:
            self.assertGreater(r["amount"], 0)
            if r["kind"] == "current":
                self.assertNotIn("warning", d["entities"][r["key"]])
            if r["kind"] == "gap":
                self.assertEqual(d["entities"][r["key"]]["measures"], 0)
            if r["kind"] == "dec":
                self.assertGreaterEqual(r["z"], 3.5)
        nav = d["entities"]["889640782"]["years"]["2025"]
        self.assertAlmostEqual(nav["dec"], 11.672497, places=5)
        self.assertFalse(nav["season"]["alert"])


indices = read("core")["cpi"]


def read_cpi(y):
    return indices[y - 2010]


if __name__ == "__main__":
    unittest.main()
