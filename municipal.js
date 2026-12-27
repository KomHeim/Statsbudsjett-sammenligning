"use strict";
const municipalities = (() => {
  let dbm,
    keys,
    code = "0301",
    peer = "1506",
    a = 2024,
    b = 2025,
    order = "growth",
    query = "",
    metric = "gross",
    scale = "resident",
    plot = "pc";
  const dates = Array.from({ length: 11 }, (_, i) => 2015 + i);
  const functions = [
    "Helsestasjon og skolehelse",
    "Annet forebyggende helsearbeid",
    "Aktivisering og service",
    "Diagnose, behandling og rehabilitering",
    "Helse og omsorg i institusjon",
    "Øyeblikkelig hjelp, døgn",
    "Institusjonslokaler",
    "Hjemmetjenester i alt",
    "Hjemmetjenester fra bofellesskap",
    "Ambulerende hjemmetjenester m.m.",
    "Medfinansiering av somatiske tjenester",
  ];
  const codes = [
    "232",
    "233",
    "234",
    "241",
    "253",
    "256",
    "261",
    "254",
    "257",
    "258",
    "255",
  ];
  const sectors = [
    "Barnehage",
    "Grunnskole",
    "Barnevern",
    "Sosialsektoren",
    "Administrasjon",
    "Kultur",
    "Plan, byggesak og miljø",
    "Næringsforvaltning",
    "Samferdsel",
    "Vann, avløp og renovasjon",
    "Kirke",
    "Kommunale boliger",
    "Brann- og ulykkesvern",
  ];
  const plotLabels = {
    pc: "Drift per innbygger",
    rate: "Årsverk per 10 000",
    staff: "KS-årsverk uten vikarer",
    agency: "Innleide sykepleiere per innbygger",
    share: "Andel av netto driftsutgifter",
  };
  const price = (v, y, end) => (v == null ? null : (v * cpi(end)) / cpi(y));
  const diff = (x, y) => (x == null || y == null ? null : y - x);
  const rate = (v, r) => (v == null || !r?.pop ? null : v / r.pop);
  const n = (v, d = 0) => (v == null ? "–" : fmt(v, d));
  const delta = (v, d = 1, t = "") =>
    v == null ? "–" : plus(v) + fmt(v, d) + t;
  const unit = (v, t = " kr", d = 0) => (v == null ? "–" : fmt(v, d) + t);
  const name = (k) => esc(dbm[k].name);
  const at = (k, y) => dbm[k]?.series[y];
  const currency = (r, k, y) =>
    price(r?.[k] == null ? null : r[k] * (k === "agency" ? 1 : 1000), y, b);
  function values(k, y) {
    const r = at(k, y);
    return {
      pc: rate(currency(r, "gross", y), r),
      rate: r?.rate,
      staff: r?.staff,
      agency: rate(currency(r, "agency", y), r),
      share: r?.share,
    };
  }
  function stats(k) {
    const x = values(k, a),
      z = values(k, b);
    return {
      growth: change(x.pc, z.pc),
      pc: z.pc,
      rate: diff(x.rate, z.rate),
      share: diff(x.share, z.share),
      agency: z.agency,
      staff: change(x.staff, z.staff),
      byChange: diff(x.agency, z.agency),
    };
  }
  function amount(r, y, p = metric) {
    if (!r) return null;
    const v = currency(r, p, y);
    return scale === "resident" ? rate(v, r) : v;
  }
  const shown = (v, signed = false) =>
    v == null
      ? "–"
      : scale === "resident"
        ? (signed ? delta(v, 0) : n(v)) + " kr"
        : kr(v, signed);
  function home(r, key) {
    if (!r) return null;
    const row = r[key];
    return (
      row[7] ?? (row[8] != null && row[9] != null ? row[8] + row[9] : null)
    );
  }
  function area(r, y, index, field) {
    if (!r) return null;
    const v = index === 7 ? home(r, field) : r[field][index];
    if (v == null) return null;
    return price(v * 1000, y, b) / (scale === "resident" ? r.pop : 1);
  }
  const select = (id, desc, options, v) =>
    `<label>${desc}<select id="${id}">${Object.entries(options)
      .map(([k, t]) => opt(k, t, String(v) === k))
      .join("")}</select></label>`;
  const table = (cols, rows, caption) =>
    `<div class="scroll" tabindex="0"><table aria-label="${caption}"><thead><tr>${cols.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${rows
      .map(
        (r) =>
          `<tr><th scope="row">${r[0]}</th>${r
            .slice(1)
            .map((v) => `<td>${v}</td>`)
            .join("")}</tr>`,
      )
      .join("")}</tbody></table></div>`;
  const card = (label, v, sub) =>
    `<div><small>${label}</small><b>${v}</b><small>${sub}</small></div>`;
  const line = (label, v, w, d = 1, u = "") => [
    label,
    unit(v, u, d),
    unit(w, u, d),
    delta(diff(v, w), d, u === " %" ? " pp" : u),
  ];
  function municipalYears() {
    const start = +Object.keys(dbm[code].series)[0];
    const note = `${b}-kroner · «–» betyr at tall mangler. ${a < start ? `${name(code)} har sammenlignbare kommunegrenser fra ${start}. ` : ""}Byråtall gjelder sykepleiere fra 2023. Tjenestetabellene nedenfor viser også hvert år.`;
    periodView.mount(
      "kmYears",
      a,
      b,
      name(code) + " år for år",
      note,
      [
        "Drift per innb.",
        "Brutto drift",
        "Netto drift",
        "Lønnsutgifter",
        "Andel netto",
        "Årsverk per 10 000",
        "KS-årsverk uten vikarer",
        "Byråutgifter",
        "Innbyggere",
        "80 år og eldre",
        name(peer) + " per innb.",
      ],
      (y) => {
        const r = at(code, y);
        return [
          unit(values(code, y).pc),
          ...["gross", "net", "pay"].map((k) => kr(currency(r, k, y))),
          unit(r?.share, " %", 1),
          n(r?.rate, 1),
          n(r?.staff, 1),
          kr(currency(r, "agency", y)),
          n(r?.pop),
          n(r?.older),
          unit(values(peer, y).pc),
        ];
      },
      () => {
        $("kmAreas").innerHTML = services(at(code, a), at(code, b));
        $("kmPlot").innerHTML = chart();
        $("kmAccounts").innerHTML = accountTables();
        $("kmKs").innerHTML = staffTable(true);
        $("kmSsb").innerHTML = staffTable(false);
        serviceView.expand(
          $("kmYears").querySelector("button").getAttribute("aria-expanded") ===
            "true",
        );
        outcomes();
      },
    );
  }

  function header() {
    const towns = (k) =>
      keys.map((id) => opt(id, dbm[id].name + " · " + id, k === id)).join("");
    return `<div class="line intro"><h1>Helse og omsorg i kommunene</h1><button id="kmSource">Metode og dekning ↓</button></div>
 <div class="km-controls"><label>Kommune<select id="kmTown">${towns(code)}</select></label>
 <label>Sammenlign med<select id="kmPeer">${towns(peer)}</select></label>
 <label>Fra<select id="kmFrom">${yrs(2015, b - 1, a)}</select></label><label>Til<select id="kmTo">${yrs(a + 1, 2025, b)}</select></label></div>
 <div id="kmYears"></div>
 <div class="kmnav"><button data-kmto="kmServices">Kostnader og tjenester</button><button data-kmto="kmPeople">Vikarer og ansatte</button><button data-kmto="kmAreas">Hvor gikk pengene?</button><button data-kmto="kmAll">Alle 357 kommuner</button><button id="kmCsv">Last ned CSV</button></div>`;
  }
  function counts(label, caption, rows) {
    const period = periodView.columns("kmYears", a, b);
    return table(
      [label, ...period, "Endring"],
      rows.map(([l, k, d = 1, u = ""]) => {
        const numbers = period.map((y) => at(code, y)?.[k]);
        return [
          l,
          ...numbers.map((v) => unit(v, u, d)),
          delta(diff(numbers[0], numbers.at(-1)), d, u === " %" ? " pp" : u),
        ];
      }),
      caption,
    );
  }
  function accountTables() {
    const period = periodView.columns("kmYears", a, b);
    return (
      table(
        ["Regnskap", ...period, "Endring", "Vekst"],
        [
          ["Brutto drift", "gross"],
          ["Netto drift", "net"],
          ["Lønnsutgifter¹", "pay"],
          ["Kjøp fra private²", "private"],
        ].map(([l, k]) => {
          const v = period.map((y) => currency(at(code, y), k, y));
          return [
            l,
            ...v.map((t) => kr(t)),
            kr(diff(v[0], v.at(-1)), true),
            pct(change(v[0], v.at(-1))),
          ];
        }),
        "Helse og omsorg i faste kroner",
      ) +
      counts("Befolkning", "Befolkning 31. desember", [
        ["Innbyggere", "pop", 0],
        ["80 år og eldre", "older", 0],
      ])
    );
  }
  function staffTable(ks) {
    return ks
      ? counts("Helse, pleie og omsorg", "KS per 1. desember", [
          ["Årsverk", "staff"],
          ["Andel på heltid", "full", 1, " %"],
          ["Snittstilling", "size", 1, " %"],
        ])
      : counts("Tjeneste", "Årsverk i omsorgen og legedekning", [
          ["Omsorg i alt", "care", 0],
          ["Herav brukerrettet", "patients", 0],
          ["Herav sykepleiere", "nurses", 0],
          ["Leger per 10 000 innb.", "doctors"],
        ]);
  }
  function summary(x, z) {
    const t = stats(code),
      baseline = values(code, a),
      start = +Object.keys(dbm[code].series)[0];
    const missing = !x || !z;
    const total = currency(z, "gross", b),
      prior = currency(x, "gross", a);
    return `<div class="line"><h2>${name(code)} · ${a}–${b}</h2><small>Kommunekonsern · ${b}-kroner · KOSTRA</small></div>
 ${missing ? `<div class="wfcall">Sammenlignbare kommunegrenser fra ${start}. Tidligere tall er utelatt ved deling eller sammenslåing. <button data-kmperiod="${start}">Vis ${start}–2025</button></div>` : ""}
 <div class="wfcards box">
 ${card("Reell vekst per innbygger", pct(t.growth), unit(baseline.pc) + " → " + unit(t.pc))}
 ${card("Andel av netto drift", unit(z?.share, " %", 1), delta(t.share, 1, " prosentpoeng"))}
 ${card("Årsverk per 10 000", n(z?.rate, 1), delta(t.rate, 1, " siden " + a))}
 ${card("Sykepleiere fra byrå", kr(currency(z, "agency", b)), z?.agency == null ? "Mangler oppgave" : unit(t.agency) + " per innbygger")}
 </div>
 ${!missing ? `<p class="wfcall"><b>${Math.abs(t.growth) < 0.05 ? "Omtrent uendret bruk per innbygger" : t.growth > 0 ? "Mer penger per innbygger" : "Mindre penger per innbygger"}.</b> Brutto driftsutgifter endret seg med ${kr(total - prior, true)} kr etter prisjustering. Med samme beløp per innbygger som i ${a} ville befolkningsendringen alene gitt ${kr(((z.pop - x.pop) * prior) / x.pop, true)} kr. Resten utgjør ${kr(total - (prior * z.pop) / x.pop, true)} kr. ${t.share == null ? "" : t.share > 0 ? "Helse og omsorg tok en større andel av netto driftsutgifter." : t.share < 0 ? "Helse og omsorg tok en mindre andel av netto driftsutgifter." : "Andelen av netto driftsutgifter var stabil."}</p>` : ""}
 <div class="km-grid"><section class="box" id="kmPlot">${chart()}</section>
 <section class="box"><h2>Hva endret seg?</h2>
 <div id="kmAccounts">${accountTables()}</div>
 <p class="hint">¹ Etter sykelønnsrefusjon. ² Art 370 gjelder tjenester som erstatter kommunens egne tjenester. Den kan ikke brukes som mål på vikarbyrå. Radene overlapper.</p></section></div>`;
  }
  function chart() {
    const options = select("kmMetric", "Vis utvikling i", plotLabels, plot);
    const ys = periodView.isOpen("kmYears")
      ? periodView.range(a, b)
      : dates.filter((y) => y <= b && at(code, y));
    const sets = [code, peer].map((k) => ys.map((y) => values(k, y)[plot]));
    const points = sets.flat().filter((v) => v != null);
    const legend = `<div class="wflegend"><span>● ${name(code)}</span><span>◆ ${name(peer)}</span></div>`;
    if (!points.length)
      return options + "<p>Ingen observasjoner for valgte år.</p>";
    const low = Math.min(...points),
      high = Math.max(...points),
      margin = Math.max((high - low) * 0.13, 1);
    const X = (i) => 73 + (ys.length === 1 ? 0.5 : i / (ys.length - 1)) * 368,
      Y = (v) => 173 - ((v - low + margin) / (high - low + 2 * margin)) * 144;
    const format = (v) => n(v, plot === "pc" || plot === "agency" ? 0 : 1);
    return (
      options +
      legend +
      `<svg role="img" aria-label="${plotLabels[plot]} for ${name(code)} og ${name(peer)}. Tall i tabellen." viewBox="0 0 476 207">
 ${(high === low ? [high] : [low, (high + low) / 2, high]).map((v) => `<text x="64" y="${Y(v) + 4}" text-anchor="end">${format(v)}</text><path d="M70 ${Y(v)}H460" stroke="#cfddda"/>`).join("")}
 ${ys.map((y, i) => `${y === a || y === b ? `<path d="M${X(i)} 17V178" stroke="#9fb4af" stroke-dasharray="4 4"/>` : ""}${i === ys.length - 1 || (i % 2 === 0 && i !== ys.length - 2) || i === 0 ? `<text x="${X(i)}" y="199" text-anchor="middle">${y}</text>` : ""}`).join("")}
 ${sets.map((vals, j) => vals.map((v, i) => (v == null ? "" : `<g fill="${j ? "#6552b0" : "#006e66"}"><title>${name(j ? peer : code)} · ${ys[i]} · ${format(v)}</title>${vals[i - 1] == null ? "" : `<path d="M${X(i - 1)} ${Y(vals[i - 1])}L${X(i)} ${Y(v)}" stroke="${j ? "#6552b0" : "#006e66"}" stroke-width="3" fill="none"/>`}${j ? `<rect x="-4" y="-4" width="8" height="8" transform="translate(${X(i)} ${Y(v)}) rotate(45)"/>` : `<circle cx="${X(i)}" cy="${Y(v)}" r="4.3"/>`}</g>`)).join("")).join("")}</svg>
 <small>${["pc", "agency"].includes(plot) ? b + "-kroner per innbygger" : plotLabels[plot]} · ${plot === "agency" ? "Kartleggingen dekker 2023–2025." : "År uten tall vises som brudd."}</small>
 <details><summary>Vis tall for begge kommuner</summary>${table(
   ["År", name(code), name(peer)],
   ys.map((y, i) => [y, ...sets.map((v) => format(v[i]))]),
   "Tidsserie for begge kommuner",
 )}</details>`
    );
  }

  const local = {};
  const localKeys = [
    "Fastlønn · 010",
    "Vikarlønn · 020",
    "Ekstrahjelp · 030",
    "Overtid · 040",
    "Faste årsverk",
    "Årsverk i vikariater",
  ];
  const molde = {
    2023: [992, 311, 1199],
    2024: [970, 311, 1176],
    2025: [963, 300, 1162],
  };
  function localPay() {
    if (code !== "3116")
      return `<p class="hint">Vil du se hvordan lønnsartene kan deles opp? <button data-kmtown="3116">Se regnskapet i Skiptvet →</button></p>`;
    // Totals in øre from the first and last accounting columns, grouped by the first three digits of each local account.
    const groups = [
      [
        "34200 Hjemmesykepleie",
        61,
        [
          [872385958, 871227925],
          [118215627, 139824388],
          [38980902, 30289644],
          [10571084, 7538408],
        ],
      ],
      [
        "34100 Sollia institusjon 1 og rehabilitering",
        57,
        [
          [1006307095, 844797223],
          [162092988, 79945875],
          [47322446, 30680095],
          [8428573, 2486534],
        ],
      ],
      [
        "34110 Sollia institusjon 2, 4 og 5",
        59,
        [
          [1487999391, 1651060325],
          [227542330, 266575294],
          [60339739, 70905871],
          [13943166, 13320187],
        ],
      ],
    ];
    const url =
      "https://www.skiptvet.kommune.no/download/18.4afd6a33198bb8f53a83b7/1755604513217/_rsregnskap_2024_160680_1_A_2527016.pdf#page=";
    return `<h3>Fastlønn og vikarlønn i Skiptvet · 2023–2024</h3><p>I hjemmesykepleien gikk fastlønn med tillegg ned i faste priser, mens direkte vikarlønn økte. Tallene gjelder utvalgte avdelinger og inkluderer ikke byråkjøp.</p>
 ${groups
   .map(
     ([title, page, vals]) =>
       `<h4>${link(url + page, title)}</h4>${table(
         ["Lønnsart", "2023, kr", "2024, kr", "Realvekst"],
         vals.map(([u, v], i) => [
           localKeys[i],
           n(u / 100),
           n(v / 100),
           pct(change(price(u, 2023, 2024), v)),
         ]),
         title,
       )}`,
   )
   .join("")}
 <p class="hint">Nominelle kroner fra årsregnskapet 2024, side 57–61. Kontoer som begynner med 101, 102, 103 og 104 er summert hver for seg med tillegg. Realvekst er korrigert med KPI. Fastlønn er en utgiftsart og kan også omfatte vikarer.</p>`;
  }

  function staff(x, z) {
    const first = currency(x, "agency", a),
      last = currency(z, "agency", b);
    const by = diff(first, last),
      own = diff(x?.staff, z?.staff);
    const source =
      "https://www.molde.kommune.no/_f/p2/i5eca407c-2bbb-43b4-a82d-9c41e658f4dd/regnskap-2025-kommunestyret-2622025.pdf#page=60";
    return `<section class="box" id="kmPeople"><p class="eye">${name(code)} · bemanning</p><h2>Vikarer eller egne ansatte?</h2>
 <p>${by == null ? "Vi mangler sammenlignbare byråtall for ett eller begge årene." : `Byråutgifter til sykepleiere endret seg med <b>${kr(by, true)} kr</b> i faste priser. `} ${own == null ? "KS mangler publiserte tall for minst ett år." : `Antall årsverk uten vikarer i KS-utvalget endret seg med <b>${delta(own)}</b>. `}${by < 0 && own > 0 ? "Målene dekker ulike grupper. Utviklingen viser ikke om de sparte pengene finansierte faste stillinger." : by < 0 && own != null && own <= 0 ? "Lavere innleie ble ikke fulgt av flere årsverk i KS-utvalget." : ""}</p>
 <div class="km-grid"><div>
 <h3>Sykepleiere fra private vikarbyråer</h3>
 ${at(code, 2024)?.disputed ? `<p class="wfcall">Publisert beløp for 2024 på ${unit(at(code, 2024).disputed)} stemmer ikke med endringen oppgitt i 2025. Derfor er byråbeløpet for 2024 utelatt fra tabeller og beregninger.</p>` : ""}
 ${table(
   ["År", "Nominelt", "I " + b + "-kr", "Per innb.¹"],
   [2023, 2024, 2025].map((y) => {
     const r = at(code, y);
     return [
       y,
       unit(r?.agency),
       kr(currency(r, "agency", y)),
       unit(rate(currency(r, "agency", y), r), " kr", 1),
     ];
   }),
   "Sykepleiervikarer fra byrå",
 )}
 <p class="hint">¹ Per innbygger i ${b}-kroner. Kartleggingen gjelder kun innleide sykepleiere. Direkte ansatte vikarer, ekstrahjelp og andre yrker er utenfor. Null betyr rapportert null. «–» betyr manglende tall.</p>
 ${a < 2023 || b < 2024 ? '<button data-kmperiod="2024">Sammenlign 2024–2025</button>' : ""}
 <h3>Ansatte uten vikarer · KS</h3>
 <div id="kmKs">${staffTable(true)}</div>
 <p class="hint">KS utelater blant annet vikarer, lærlinger og kortvarige arbeidsforhold. Utvalget gir en indikasjon på egen bemanning. Det teller ikke bare fast ansatte. Heltid beskriver arbeidstid, ikke ansettelsesform.</p>
 </div><div>
 <h3>Avtalte årsverk · SSB</h3>
 <div id="kmSsb">${staffTable(false)}</div>
 <p class="hint">SSB og KS dekker ulike deler av tjenestene. Differansen mellom dem er ikke antallet vikarer. Undergruppene kan overlappe.</p>
 ${
   code === "1506"
     ? `<h3>Molde kommunes egne tall</h3>${table(
         ["Helse og omsorg", 2023, 2024, 2025],
         ["Faste årsverk", "Variable årsverk", "Utførte årsverk"].map(
           (l, i) => [l, ...Object.values(molde).map((v) => n(v[i]))],
         ),
         "Kommunens sektorregnskap",
       )}<p class="hint">Molde rapporterte sju færre faste årsverk i 2025 enn i 2024. Kommunens sektortall og KS-utvalget har ulik avgrensning. Variable årsverk kan også omfatte andre enn vikarer. ${link(source, "Årsregnskap 2025, s. 60")}</p>`
     : `<div class="wfcall"><b>Hvor mye gikk til fast ansatte?</b><p>KOSTRA-tabellen skiller ikke ut fastlønn og direkte vikarlønn for ${name(code)} i denne serien. Lavere innleie er ikke i seg selv dokumentasjon på flere faste stillinger.</p><button data-kmtown="1506">Se faste årsverk i Molde →</button></div>`
 }
 </div></div>
 ${localPay()}
 <details><summary>Undersøk fastlønn og vikarlønn med kommunens egne tall</summary>
 <p>Bruk samme avgrensning for begge år. Skriv inn nominelle kroner fra kommunens regnskap og årsverk fra personaloversikten. Tallene blir kun i denne fanen til du laster siden på nytt.</p>
 <div class="km-entry"><b>Lokale tall</b><b>${a}</b><b>${b}</b>
 ${localKeys.map((l, i) => `<span>${l}</span>${[a, b].map((y) => `<input inputmode="decimal" aria-label="${l} ${y}" data-kmfield="${y}-${i}" value="${esc(local[code + "-" + y + "-" + i] ?? "")}" placeholder="Ukjent">`).join("")}`).join("")}</div>
 <div id="kmLocal" aria-live="polite">${manual()}</div>
 <p class="hint">Art 010 kan også omfatte vikarer som erstatter en ansatt i ulønnet permisjon. Art 020 dekker vikarlønn i tillegg til ordinær lønn. Bruk årsverk etter ansettelsesform for å etterprøve utviklingen.</p>
 <details><summary>Vis forslag til innsynsforespørsel</summary>
 <textarea readonly rows="8" aria-label="Forslag til innsynsforespørsel">Hei! Jeg ber om innsyn i regnskap og bemanningsoversikter for helse og omsorg i ${name(code)} i ${a} og ${b}. Jeg ønsker regnskapsførte beløp per KOSTRA-funksjon innen FGK9 for art 010 fastlønn, 020 vikarlønn, 030 ekstrahjelp og 040 overtid, samt spesifisert innleie fra vikarbyråer fordelt på yrkesgrupper. Jeg ber også om årlig gjennomsnitt av lønnede årsverk fordelt på faste stillinger, vikariater og øvrige midlertidige stillinger, og eventuelle merknader om endret organisering. Gjerne som Excel eller CSV, kun summer uten personopplysninger.</textarea></details></details></section>`;
  }
  function manual() {
    let invalid = false;
    const rows = localKeys
      .map((l, i) => {
        const v = [a, b].map((y) => {
          const raw = (local[code + "-" + y + "-" + i] ?? "")
            .replace(/\s/g, "")
            .replace(",", ".");
          if (!raw) return null;
          if (!/^-?\d+(\.\d+)?$/.test(raw) || !Number.isFinite(+raw)) {
            invalid = true;
            return null;
          }
          return i < 4 ? price(+raw, y, b) : +raw;
        });
        if (v.every((w) => w == null)) return null;
        return i < 4
          ? [l, ...v.map((w) => kr(w)), kr(diff(...v), true)]
          : line(l, ...v);
      })
      .filter(Boolean);
    return (
      (invalid
        ? "<p>Kontroller tallene. Bruk mellomrom som tusenskille og komma som desimaltegn.</p>"
        : "") +
      (rows.length
        ? `<h4>Egne tall · ${b}-kroner og årsverk</h4>${table(["Kategori", a, b, "Endring"], rows, "Egne tall")}`
        : "")
    );
  }
  function services(x, z) {
    const period = periodView.columns("kmYears", a, b);
    const groups = [7, 4, 3, 0, 1, 2, 5, 6, ...(a === 2015 ? [10] : [])];
    const rows = groups
      .map((i) => {
        const v = area(x, a, i, "parts"),
          w = area(z, b, i, "parts");
        return {
          i,
          v,
          w,
          d: diff(v, w),
          pay: diff(area(x, a, i, "wages"), area(z, b, i, "wages")),
        };
      })
      .sort((u, v) => Math.abs(v.d) - Math.abs(u.d));
    const max = Math.max(1, ...rows.map((r) => Math.abs(r.d)));
    const sub = (i, y) => area(at(code, y), y, i, "parts");
    const category = (r, y, i) => {
      if (i === -1) return amount(r, y);
      const v = r?.sectors[i][["gross", "net", "pay"].indexOf(metric)];
      return v == null
        ? null
        : price(v * 1000, y, b) / (scale === "resident" ? r.pop : 1);
    };
    return `<div class="line"><h2>Hvor gikk pengene?</h2>${select("kmScale", "Vis beløp", { resident: "Per innbygger", total: "Kommunen totalt" }, scale)}</div>
 <p>Brutto drift for helse og omsorg i ${b}-kroner. ${x && z && rows[0].d != null ? `Størst utslag kom innen <b>${functions[rows[0].i].toLowerCase()}</b> med ${shown(rows[0].d, true)}. ` : ""}Siste kolonne viser hvor mye lønnsutgiftene endret seg innen samme tjeneste.</p>
 ${table(
   ["Tjeneste", ...period, "Endring", "Herav lønnsendring"],
   rows.map(({ i, v, w, d, pay }) => [
     serviceView.button(codes[i], functions[i]) +
       `<small>${i === 7 ? "254 / 257 + 258" : codes[i]}</small>`,
     ...period.map((y) => shown(sub(i, y))),
     `<div class="km-bar">${shown(d, true)}<i style="width:${(Math.abs(d) * 100) / max}%;background:${d < 0 ? "var(--red)" : "var(--teal)"}"></i></div>`,
     shown(pay, true),
   ]),
   "Endring i utgifter og lønn per tjeneste",
 )}
 <p class="hint">Hjemmetjenester summerer 257 og 258 fra 2024. Tidligere ble 254 brukt. Endret føringspraksis kan påvirke sammenligningen. Funksjon 255 utgikk etter 2015.</p>
 ${
   b >= 2024
     ? table(
         ["Herav hjemmetjenester", ...period],
         [8, 9].map((i) => [
           functions[i],
           ...period.map((y) => shown(sub(i, y))),
         ]),
         "Hjemmetjenester fra 2024",
       )
     : ""
 }
 <div class="line"><h3>Hvordan ble andre tjenester prioritert?</h3>${select("kmMeasure", "Regnskapsmål", { gross: "Brutto drift", net: "Netto drift", pay: "Lønnsutgifter" }, metric)}</div>
 ${table(
   ["Tjenesteområde", ...period, "Endring", "Vekst"],
   ["Helse og omsorg", ...sectors].map((l, j) => {
     const v = category(x, a, j - 1),
       w = category(z, b, j - 1);
     return [
       serviceView.button(j === 0 ? "FGK9" : j - 1, l),
       ...period.map((y) => shown(category(at(code, y), y, j - 1))),
       shown(diff(v, w), true),
       pct(change(v, w)),
     ];
   }),
   "Kommunens tjenesteområder",
 )}
 <small>Utvalgte tjenesteområder i ${b}-kroner. Gruppene kan overlappe. Negativ netto drift betyr at driftsinntektene overstiger driftsutgiftene.</small>`;
  }

  function rank() {
    const q = query.toLowerCase().trim();
    const list = keys
      .filter((k) => k.includes(q) || dbm[k].name.toLowerCase().includes(q))
      .map((k) => ({ k, ...stats(k) }));
    list.sort((x, y) => (y[order] ?? -Infinity) - (x[order] ?? -Infinity));
    $("kmList").innerHTML =
      `<p class="hint">${list.length} kommuner · ${a}–${b} · sortert fra høyest til lavest · «–» mangler grunnlag</p>` +
      table(
        [
          "Åpne kommune",
          "Drift per innb.",
          "Reell vekst",
          "Δ andel netto",
          "Δ årsverk per 10 000",
          "KS-årsverk, vekst",
          "Byrå per innb.",
          "Δ byrå per innb.",
        ],
        list.map((r) => [
          `<button data-kmtown="${r.k}">${name(r.k)}</button>`,
          unit(r.pc),
          pct(r.growth),
          delta(r.share, 1, " pp"),
          delta(r.rate),
          pct(r.staff),
          unit(r.agency),
          delta(r.byChange, 0, " kr"),
        ]),
        "Sammenligning av kommuner",
      );
  }
  function methods() {
    const ssb = (n) => link("https://www.ssb.no/statbank/table/" + n + "/", n);
    return `<details id="kmMethods" class="box"><summary>Metode, kilder og dekning</summary>
 <p><b>Økonomi.</b> SSB KOSTRA ${ssb(12367)} og ${ssb(12362)}. Kommunekonsern, gruppe FGK9. Brutto driftsutgifter (AGD10) viser omfanget av tjenestene. Netto driftsutgifter (AGD2) viser hva kommunen selv må finansiere. Nettoandelen sier noe om prioritering i forhold til andre tjenester. AG16 er lønn etter sykelønnsrefusjon, inkludert sosiale utgifter.</p>
 <p>Vi justerer kroner med samme ${link("https://www.ssb.no/priser-og-prisindekser/konsumpriser/statistikk/konsumprisindeksen", "KPI")} som statsbudsjettet og deler på folketall 31.12. fra ${ssb(11805)}. KPI dekker forbrukerpriser. Endret behov, alder, lønnsnivå, kjøp av private tjenester og kostnadsutvikling kan påvirke hva kommunen får for pengene.</p>
 <p><b>Geografi.</b> Dagens 357 kommuner, 2015–2025. En-til-en-endringer av kommunenummer er koblet via ${link("https://www.ssb.no/klass/klassifikasjoner/131", "SSB Klass")}. Vi avbryter serien ved deling og sammenslåing. Små grensejusteringer kan forekomme. Vi viser ikke delår eller budsjett som regnskap.</p>
 <p><b>Bemanning.</b> SSB ${ssb(12209)} og ${ssb(14534)} måler henholdsvis dekning i helse og omsorg og avtalte årsverk i omsorgen. ${link("https://www.ks.no/fagomrader/statistikk-og-analyse/statistikk-om-heltid--deltid/statistikk-for-heltid-og-stillingsstorrelse/", "KS, PAI per 1. desember")} gir årsverk, heltid og stillingsstørrelse i helse, pleie og omsorg. KS skjuler enkelte små grupper. I 2025 finnes KS-tall for 299 kommuner. Tall fra lokale årsrapporter vises særskilt når de er lagt inn.</p>
 <p><b>Innleie.</b> ${link("https://www.nsf.no/artikkel/fall-i-vikarutgifter-i-kommunene", "Norsk Sykepleierforbund og Zynk")}, publisert av Sykepleien for ${link("https://sykepleien.no/2024/09/sa-mye-penger-brukte-din-kommune-pa-sykepleiervikarer", "2023")}, ${link("https://sykepleien.no/2025/09/kraftig-reduksjon-i-innleie-av-sykepleiervikarer", "2024")} og ${link("https://sykepleien.no/vikarregningen-falt-med-30-prosent-men-knapt-okning-i-sykepleierarsverk", "2025")}. Beløpene bygger på kommunenes oppgaver om sykepleiervikarer fra private byråer. 352 kommuner har tall i 2025, derav 116 med rapportert null. I 2024 er byråbeløp for Hjelmeland, Drangedal og begge Våler-kommunene utelatt på grunn av avvik mot neste års kartlegging. Folketall er alltid fra SSB. Dette er ikke et tillegg til brutto drift.</p>
 <p>${link("https://www.regjeringen.no/contentassets/6c6489a12cc14a32ac784028155ef403/veileder-til-kontoplanen-i-kostra-for-2026.pdf", "KOSTRA-veilederen")} skiller ut innleie fra private på art 271 fra 2026. Tidligere art 270 omfattet flere typer tjenester. Ingen av disse er brukt som beløp for vikarer her.</p></details>`;
  }
  function exportCsv() {
    const main = ["gross", "net", "pay", "private"];
    const rows = [
      [
        "Kommunenummer",
        "Navn",
        "År",
        "Historisk kode",
        "Folketall",
        "80+",
        "Brutto kr",
        "Netto kr",
        "Lønn kr",
        "Kjøp fra private art 370 kr",
        "Andel netto %",
        "Årsverk per 10000",
        "Legeårsverk per 10000",
        "Omsorg årsverk",
        "Brukerrettet årsverk",
        "Sykepleierårsverk omsorg",
        "KS årsverk uten vikarer",
        "KS heltid %",
        "KS stillingsstørrelse %",
        "NSF byrå sykepleiere kr",
        "KPI",
        ...codes.map((c) => "Brutto kr " + c),
        ...codes.map((c) => "Lønn kr " + c),
        ...sectors.flatMap((l) =>
          ["Brutto", "Netto", "Lønn"].map((m) => l + " " + m + " kr"),
        ),
      ],
    ];
    for (const k of [code, peer])
      for (const y of dates) {
        const r = at(k, y);
        if (r && y >= a && y <= b)
          rows.push([
            k,
            dbm[k].name,
            y,
            r.code,
            r.pop,
            r.older,
            ...main.map((f) => (r[f] == null ? null : 1000 * r[f])),
            r.share,
            r.rate,
            r.doctors,
            r.care,
            r.patients,
            r.nurses,
            r.staff,
            r.full,
            r.size,
            r.agency,
            cpi(y),
            ...[...r.parts, ...r.wages, ...r.sectors.flat()].map((v) =>
              v == null ? null : 1000 * v,
            ),
          ]);
      }
    download(`kommuner-${code}-${peer}-${a}-${b}-nominelle-kr`, rows);
  }
  function outcomes() {
    serviceView.draw({ a, b, code, peer, at, name, price, table });
  }
  function render() {
    const x = at(code, a),
      z = at(code, b);
    $("komm").innerHTML =
      header() +
      summary(x, z) +
      '<section class="box" id="kmServices"></section>' +
      staff(x, z) +
      `<section class="box" id="kmAreas">${services(x, z)}</section>
 <section class="box"><h2>År for år · ${name(code)}</h2>
 <p class="hint">Beløp i ${b}-kroner. CSV-filen har nominelle kroner for begge valgte kommuner i valgt periode.</p>
 ${table(
   [
     "År",
     "Brutto drift",
     "Per innb.",
     "Andel netto",
     "Årsverk per 10 000",
     "KS-årsverk",
     "Byrå, sykepleiere",
   ],
   dates
     .filter((y) => at(code, y))
     .map((y) => {
       const r = at(code, y);
       return [
         y,
         kr(currency(r, "gross", y)),
         unit(values(code, y).pc),
         unit(r.share, " %", 1),
         n(r.rate, 1),
         n(r.staff, 1),
         kr(currency(r, "agency", y)),
       ];
     }),
   "Helse og omsorg år for år",
 )}</section>
 <section id="kmAll" class="box"><h2>Alle kommuner</h2><p>Velg en kommune for å åpne regnskapet. Endring i byråutgifter gjelder innleide sykepleiere per innbygger, justert for KPI.</p>
 <div class="line"><input type="search" id="kmFind" aria-label="Søk etter kommune" placeholder="Navn eller kommunenummer" value="${esc(query)}">
 ${select("kmOrder", "Sorter etter", { growth: "Realvekst per innbygger", pc: "Brutto drift per innbygger", share: "Endret andel av netto drift", rate: "Endring i årsverk per 10 000", staff: "Vekst i KS-årsverk", agency: "Sykepleierbyrå per innbygger", byChange: "Endring i byrå per innbygger" }, order)}</div><div id="kmList"></div></section>${methods()}`;
    municipalYears();
    outcomes();
    rank();
  }
  const hash = () => `#kommuner/${code}/${a}/${b}/${peer}`;
  function route(h) {
    const [, k, start, end, p, indicator] = h.split("/");
    serviceView.choose(
      indicator,
      indicator ? h.split("/")[6] || "pc" : undefined,
    );
    if (keys.includes(k)) code = k;
    if (keys.includes(p)) peer = p;
    if (code === peer) peer = code === "0301" ? "1506" : "0301";
    if (dates.includes(+start) && dates.includes(+end) && +start < +end) {
      a = +start;
      b = +end;
    }
    render();
  }
  function go() {
    if (location.hash === hash()) {
      render();
      window.scrollTo(0, 0);
    } else location.hash = hash();
  }
  function switchTown(k) {
    if (k === peer) peer = code;
    code = k;
    go();
  }
  async function init() {
    [dbm] = await Promise.all([decode("municipalData"), serviceView.init()]);
    serviceView.bind($("komm"), outcomes);
    keys = Object.keys(dbm).sort((i, j) =>
      dbm[i].name.localeCompare(dbm[j].name, "nb"),
    );
    $("kommTab").onclick = go;
    $("komm").addEventListener("change", (e) => {
      const { id, value } = e.target;
      switch (id) {
        case "kmTown":
          switchTown(value);
          break;
        case "kmPeer":
          if (value === code) code = peer;
          peer = value;
          go();
          break;
        case "kmFrom":
          a = +value;
          go();
          break;
        case "kmTo":
          b = +value;
          go();
          break;
        case "kmOrder":
          order = value;
          rank();
          break;
        case "kmMetric":
          plot = value;
          $("kmPlot").innerHTML = chart();
          $("kmMetric").focus({ preventScroll: true });
          break;
        case "kmScale":
        case "kmMeasure":
          scale = $("kmScale").value;
          metric = $("kmMeasure").value;
          $("kmAreas").innerHTML = services(at(code, a), at(code, b));
          $(id).focus({ preventScroll: true });
          break;
      }
    });
    $("komm").addEventListener("click", (e) => {
      const t = e.target.closest("button");
      if (!t) return;
      const d = t.dataset;
      if (d.svstart) {
        a = +d.svstart;
        b = +d.svend;
        location.hash = hash() + "/" + serviceView.path();
      }
      if (d.kmtown) switchTown(d.kmtown);
      if (d.kmto) $(d.kmto).scrollIntoView();
      if (d.kmperiod) {
        a = +d.kmperiod;
        b = 2025;
        go();
      }
      if (t.id === "kmCsv") exportCsv();
      if (t.id === "kmSource") {
        $("kmMethods").open = true;
        $("kmMethods").scrollIntoView();
      }
    });
    $("komm").addEventListener("input", (e) => {
      if (e.target.id === "kmFind") {
        query = e.target.value;
        rank();
      }
      if (e.target.dataset.kmfield) {
        local[code + "-" + e.target.dataset.kmfield] = e.target.value;
        $("kmLocal").innerHTML = manual();
      }
    });
  }
  return { init, route, home };
})();
