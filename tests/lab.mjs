import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const model = vm.runInNewContext(
  fs.readFileSync("analyse/model.js", "utf8") + ";budgetLab",
);
const base = JSON.parse(fs.readFileSync("api/scenario.json"));
const settings = Object.fromEntries(
  Object.entries(model.settings).map(([k, v]) => [k, v[3]]),
);
for (const target of [25, 50, 100, 200, 400, 800]) {
  const r = model.project(base, settings, target);
  assert.equal(r.gross, 0);
  assert.equal(r.missing, target * 1e9);
  const cuts = model.project(
    base,
    {
      ...settings,
      wage: 10,
      productivity: 20,
      transition: 50,
      tax: 30,
      investment: 10,
    },
    target,
  );
  const gross = 0.1 * (base.values.wage + base.values.investment);
  assert(Math.abs(cuts.annual - (gross - 0.03 * base.values.wage)) < 0.01);
  assert(
    Math.abs(cuts.scenario.at(-1)[1] - (20 * cuts.annual - gross / 2)) < 0.01,
  );
  assert(Math.abs(cuts.capacity - 8) < 1e-8);
  assert.equal(
    cuts.annual,
    model.project(
      base,
      { ...settings, wage: 10, tax: 30, investment: 10 },
      target,
    ).annual,
  );
}
const history = model.history(
  [
    [2010, 100],
    [2011, 101],
  ],
  1,
);
assert.equal(history[1][2], 100);
console.log("OK · scenarios and counterfactuals");
