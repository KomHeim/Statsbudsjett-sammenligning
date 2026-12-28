"use strict";
const budgetLab = (() => {
  const settings = {
    consult: ["Konsulentutgifter", 100, 1, 0],
    purchase: ["Andre kjøp og leie", 100, 1, 0],
    wage: ["Lønn og årsverk", 100, 1, 0],
    investment: ["Investeringer", 100, 1, 0],
    municipal: ["Overføringer til kommuneforvaltningen", 100, 1, 0],
    transfer: ["Andre overføringer", 100, 1, 0],
    transition: ["Omstilling i år 1", 150, 5, 0],
    tax: ["Bortfall av skatt på lønn", 60, 1, 0],
    productivity: ["Produktivitet etter omstilling", 50, 1, 0],
    uncertainty: ["Avvik fra årlig netto", 50, 1, 10],
  };
  function history(rows, rate) {
    return rows.map(([year, cost]) => [
      year,
      cost,
      cost / (1 + rate / 100) ** (year - rows[0][0]),
    ]);
  }
  function project(base, s, target) {
    const effects = Object.fromEntries(
      Object.entries(base.values).map(([k, v]) => [k, (v * s[k]) / 100]),
    );
    const gross = Object.values(effects).reduce((x, y) => x + y, 0),
      tax = (effects.wage * s.tax) / 100,
      annual = gross - tax;
    const once = (gross * s.transition) / 100,
      fte = (base.fte * s.wage) / 100;
    const capacity =
      100 * ((1 - s.wage / 100) * (1 + s.productivity / 100) - 1);
    const scenario = [1, 5, 10, 20].map((t) => [
      t,
      annual * t - once,
      annual * t * (1 - s.uncertainty / 100) - once,
      annual * t * (1 + s.uncertainty / 100) - once,
    ]);
    return {
      effects,
      gross,
      tax,
      annual,
      once,
      fte,
      capacity,
      scenario,
      missing: Math.max(0, target * 1e9 - annual),
    };
  }
  return { settings, history, project };
})();
