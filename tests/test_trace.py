import sys, unittest
from pathlib import Path
from collections import Counter, defaultdict
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from audit_data import read
from flows import org, contracts, enrich
from patterns import panel, step, detect, continuous
from evidence import scan


class Trace(unittest.TestCase):
    def test_sources(self):
        f = read("flow")
        groups = defaultdict(list)
        seen = set()
        for r in f["rows"]:
            key = r["kind"], r["id"]
            self.assertNotIn(key, seen)
            seen.add(key)
            groups[r["kind"]].append(r)
            if r["kind"] == "national":
                self.assertNotIn("value", r)
                self.assertNotIn("recipient", r)
                continue
            self.assertEqual(org(r["recipient"]), r["recipient"])
            if r["kind"] == "grant":
                self.assertGreaterEqual(r["value"], 1000000)
            else:
                self.assertEqual(org(r["buyer"]), r["buyer"])
                self.assertGreater(r["value"], 1)
        self.assertEqual(set(groups), {"ted", "frame", "grant", "national"})
        procedures = [r["procedure"] for r in groups["ted"] + groups["frame"]]
        self.assertEqual(len(procedures), len(set(procedures)))
        self.assertEqual(enrich(f["rows"]), f["stats"])
        for n, size, total, hhi, top, part in f["stats"].values():
            self.assertTrue(
                n >= size > 0 and total > 0 and 0 < hhi <= 10000 and 0 < part <= 100
            )
        self.assertFalse(org("921221968"))
        self.assertEqual(org("NO 921 221 967 MVA"), "921221967")

    def test_single_winner(self):
        r = {
            "procedure-identifier": "a",
            "notice-identifier": "x",
            "buyer-name": {"eng": ["A"]},
            "buyer-identifier": ["921221967"],
            "winner-name": {"eng": ["B"]},
            "winner-identifier": ["889640782"],
            "publication-date": "2025-01-01",
            "publication-number": "1",
            "result-value-notice": "9000",
            "result-value-cur-notice": "NOK",
            "winner-selection-status": ["selec-w"],
            "framework-agreement-lot": ["none"],
        }
        self.assertEqual(len(list(contracts([r]))), 1)
        self.assertFalse(list(contracts([r, r])))
        for k, v in [
            ("winner-identifier", ["889640782", "971032081"]),
            ("change-notice-version-identifier", "a"),
            ("result-value-cur-notice", "EUR"),
            ("framework-agreement-lot", []),
        ]:
            self.assertFalse(list(contracts([{**r, k: v}])))

    def test_documents(self):
        d = read("delivery")
        projects = [r for r in d["rows"] if r["kind"] == "project"]
        self.assertEqual(len(projects), 18)
        self.assertEqual(d["total"], 3450)
        self.assertEqual(sum(r["delta"] for r in projects), 3451)
        self.assertTrue(
            all(abs(r["result"] - r["plan"] - r["delta"]) <= 1 for r in projects)
        )
        self.assertTrue(any(r["result"] is None for r in d["rows"]))
        docs = read("evidence")
        self.assertGreater(len(docs), 40)
        for url, h in d["sources"].values():
            self.assertTrue(any(x["url"] == url and x.get("hash") == h for x in docs))
        self.assertEqual(
            scan("Kostnadsramme\fgevinstrealise-\nring\f"),
            {"project": [1], "benefit": [2]},
        )

    def test_model(self):
        p = read("pattern")
        x = p["state"]
        original = [(r["rank"], r["signal"]) for r in x]
        detect(x)
        self.assertEqual(original, [(r["rank"], r["signal"]) for r in x])
        for r in x:
            self.assertEqual(r["signal"], min(r["rank"]) >= 95)
            self.assertTrue(all(v[3] >= 50 and v[3] >= v[4] >= 0 for v in r["years"]))
        b = panel([r["values"] for r in p["paired"]])
        self.assertAlmostEqual(b["beta"], p["fit"]["beta"])
        self.assertTrue(np.allclose(b["interval"], p["fit"]["interval"]))
        # Entity and year intercepts should disappear under two-way demeaning.
        v = np.random.default_rng(42).normal(size=(30, 7))
        z = 0.5 * v + np.arange(30)[:, None] / 20 + np.arange(7)[None, :]
        self.assertAlmostEqual(panel(np.exp(np.stack([v, z], axis=-1)))["beta"], 0.5)
        self.assertIsNone(step([10] * 10))
        self.assertEqual(step([10] * 5 + [20] * 5)[0], 2021)
        self.assertFalse(continuous([None]))
        self.assertFalse(continuous([{"basis": "srs"}]))
        self.assertFalse(
            continuous(
                [
                    dict(complete=True, real=1, basis="cash", names=[name])
                    for name in ["a", "b"]
                ]
            )
        )


if __name__ == "__main__":
    unittest.main()
