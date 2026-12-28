"use strict";
const el = (id) => document.getElementById(id);
const screenBox = el("screen");
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const fmt = (v, d = 0) =>
  Number.isFinite(v)
    ? v.toLocaleString("nb-NO", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      })
    : "–";
const kr = (v) =>
  !Number.isFinite(v)
    ? "–"
    : Math.abs(v) >= 1e9
      ? fmt(v / 1e9, 2) + " mrd. kr"
      : Math.abs(v) >= 1e6
        ? fmt(v / 1e6, 2) + " mill. kr"
        : fmt(v) + " kr";
const pct = (v) => (Number.isFinite(v) ? fmt(v, 1) + " %" : "–");
const link = (url, title) => `<a href="${esc(url)}">${esc(title)}</a>`;
const panel = (v) => `<section class="box">${v}</section>`;
const hint = (v) => `<p class="hint">${v}</p>`;
const notice = (v) => `<p class="note">${v}</p>`;
const heading = (topic, h, desc) =>
  `<div class="kicker">${topic}</div><h1>${h}</h1><p>${desc}</p>`;
const select = (id, title, opts, current) =>
  `<label>${title}<select id="${id}">${opts.map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(current) ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
const names = (items) =>
  Object.entries(items)
    .map(([k, v]) => [k, v.name])
    .sort((a, b) => a[1].localeCompare(b[1], "nb"));
const tiles = (...pairs) =>
  `<div class="avStats">${pairs.map(([a, b, c]) => `<div><small>${a}</small><b>${b}</b><small>${c || ""}</small></div>`).join("")}</div>`;
const bars = (rows) => {
  const max = Math.max(1, ...rows.map((row) => row[1] ?? 0));
  return rows
    .map(
      ([label, v, text, alt]) =>
        `<div class="labBar"><span>${label}</span><div class="labTrack ${alt ? "alt" : ""}"><i style="width:${(100 * (v || 0)) / max}%"></i></div><strong>${text}</strong></div>`,
    )
    .join("");
};
const table = (fields, rows, marks = []) =>
  `<div class="scroller"><table><thead><tr>${fields.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row, i) => `<tr class="${marks.includes(i) ? "mark" : ""}">${row.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const actions = (file, extra = "") =>
  `<div class="actions">${extra}<button id="csv">CSV ↓</button><button id="json">JSON ↓</button>${location.protocol === "file:" ? "" : link("../api/" + file, "Kildedata ↗")}</div>`;
let offline,
  download,
  active = 0;
const cache = new Map();
async function fetchData(file) {
  if (location.protocol === "file:") {
    if (!offline)
      offline = (async () => {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "local.js";
          s.onload = resolve;
          s.onerror = reject;
          document.body.append(s);
        });
        const bytes = Uint8Array.from(atob(window.labData), (c) =>
          c.charCodeAt(0),
        );
        return new Response(
          new Blob([bytes])
            .stream()
            .pipeThrough(new DecompressionStream("gzip")),
        ).json();
      })();
    return (await offline)[file];
  }
  const r = await fetch("../api/" + file);
  if (!r.ok) throw Error(file);
  return r.json();
}
const get = (file) => {
  if (!cache.has(file)) cache.set(file, fetchData(file));
  return cache.get(file);
};
function exportData(type) {
  const [file, headers, rows, obj] = download;
  const cell = (x) => {
    let v = String(x ?? "");
    if (typeof x === "string" && /^\s*[=+@-]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  const content =
    type === "csv"
      ? "\ufeff" +
        [headers, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")
      : JSON.stringify(obj, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: type === "csv" ? "text/csv;charset=utf-8" : "application/json",
    }),
  );
  a.download = file + "." + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function trend(rows, unit, labels = ["Registrert", "Alternativ"]) {
  const w = matchMedia("(max-width:650px)").matches ? 390 : 820,
    h = 238;
  const all = rows.flatMap((r) => r.slice(1, 3)).filter(Number.isFinite);
  if (!all.length || rows.length < 2) return "";
  const ceiling = Math.max(...all) * 1.07,
    floor = Math.max(0, Math.min(...all) * 0.85);
  const x = (i) => 69 + ((w - 98) * i) / (rows.length - 1),
    y = (v) => h - 35 - (184 * (v - floor)) / (ceiling - floor || 1);
  const grid = Array.from(
    { length: 4 },
    (_, j) => floor + (ceiling - floor) * (j / 3),
  )
    .map(
      (v) =>
        `<path d="M65 ${y(v)}H${w - 20}" stroke="#dde7e4"/><text text-anchor="end" x="58" y="${y(v) + 5}">${fmt(v, ceiling < 100 ? 1 : 0)}</text>`,
    )
    .join("");
  const ticks = rows
    .map(([year], i) =>
      i === 0 ||
      i === rows.length - 1 ||
      (i % Math.ceil(rows.length / (w > 420 ? 7 : 3)) === 0 &&
        i < rows.length - 2)
        ? `<text x="${x(i)}" y="230" text-anchor="middle">${year}</text>`
        : "",
    )
    .join("");
  const lines = [1, 2]
    .map((j) => {
      const color = j === 1 ? "#08786c" : "#7063ae";
      return rows
        .map((r, i) => {
          const v = r[j];
          if (!Number.isFinite(v)) return "";
          const prior = rows[i - 1]?.[j];
          return (
            (Number.isFinite(prior)
              ? `<path d="M${x(i - 1)} ${y(prior)}L${x(i)} ${y(v)}" stroke="${color}" stroke-width="2.8" ${j === 2 ? 'stroke-dasharray="6 3"' : ""}/>`
              : "") +
            `<circle r="3.8" cx="${x(i)}" cy="${y(v)}" fill="${color}"><title>${r[0]} · ${labels[j - 1]} · ${fmt(v, 2)} ${unit}</title></circle>`
          );
        })
        .join("");
    })
    .join("");
  return `<div class="key"><b>${labels[0]}</b><b>${labels[1]}</b>${unit}</div><svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${labels.join(" og ")} i ${unit}"><title>Årlig utvikling</title>${grid + ticks + lines}</svg>`;
}
const reasons = {
  missing: "Mangler utgift, oppholdsdøgn eller ett av de to oppfølgingsmålene.",
  few: "Færre enn åtte andre enheter har sammenlignbare målinger.",
  outside:
    "Ingen kombinasjon av de andre enhetene når begge de målte nivåene. Vi kan derfor ikke anslå en referansekostnad.",
};
async function efficiency(university, id) {
  const index = await get(
    university ? "universiteter.json" : "kommuner/index.json",
  );
  const k = Object.hasOwn(index, id) ? id : university ? "874789542" : "1506";
  const file = university ? "universiteter.json" : `kommuner/${k}/2025.json`;
  const d = university ? index[k] : await get(file);
  const ref = d.model,
    r = d.series?.["2025"];
  const peers = university
    ? Object.fromEntries(Object.entries(index).filter(([i]) => i !== k))
    : d.peers;
  const actual = university ? d.values[0] : r?.realDay;
  const gap = university ? actual * (1 - ref.ratio) : ref.gap;
  const base = university ? "universitet" : "kommune";
  const rows = Object.entries(peers).sort(
    ([i], [j]) => (ref.weights?.[j] || 0) - (ref.weights?.[i] || 0),
  );
  const href = (i) => "#" + base + "/" + i;
  const titles = university
    ? ["Drift", "Studiepoeng", "Publiseringspoeng", "Studiekvalitet / 5"]
    : ["Kr/døgn", "Oppholdsdøgn", "Legetimer", "Legevurdert", "80+", "Korttid"];
  const values = (t) =>
    university
      ? [...t.values, t.rating]
      : [t.realDay, t.days, t.doctor, t.exam, t.old, t.short];
  const format = (t) =>
    university
      ? [
          kr(t.values[0]),
          fmt(t.values[1]),
          fmt(t.values[2], 1),
          fmt(t.rating, 2),
        ]
      : [
          fmt(t.realDay),
          fmt(t.days),
          fmt(t.doctor, 2),
          pct(t.exam),
          pct(t.old),
          pct(t.short),
        ];
  const count = Object.values(index).filter((t) =>
    Number.isFinite(university ? t.model.ratio : t.score),
  ).length;
  const title = university ? "Utdanning og forskning" : "Institusjonsomsorg";
  const intro = university
    ? "Vi sammenholder driftskostnader med avlagte studiepoeng og publiseringspoeng. Fagprofil, forskningsinfrastruktur og andre oppgaver varierer."
    : "Hva koster et oppholdsdøgn sammenlignet med kommuner som samlet oppnår minst like høye verdier for legetimer og legevurderinger?";
  const fields = ["Enhet", "ID", "Vekt", ...titles];
  const raw = [
    [d.name, k, null, ...(university || r ? values(university ? d : r) : [])],
    ...rows.map(([i, t]) => [
      t.name,
      i,
      ref.weights?.[i] ?? null,
      ...values(t),
    ]),
  ];
  download = [
    base + "-" + k,
    fields,
    raw,
    { selected: k, unit: d, references: peers },
  ];
  const controls = select(
    "unit",
    university ? "Universitet" : "Kommune",
    names(index),
    k,
  );
  const unit = university ? "Drift" : "Kroner per døgn";
  const warning = university
    ? "Utvalget er lite. Sammensetningen av fag og forskning kan forklare mye av forskjellen."
    : "Legetimer per uke per beboer og andel langtidsbeboere vurdert av lege fanger bare deler av tjenestekvaliteten. Pleiebehov, geografi og beleggsgrad kan variere.";
  const weights = Object.entries(ref.weights || {}).sort((a, b) => b[1] - a[1]);
  const details = ref.reason
    ? panel(
        `<h2>Ingen sikker referanse for ${esc(d.name)}</h2>${notice(reasons[ref.reason])}${actual ? hint(unit + " · " + kr(actual)) : ""}`,
      )
    : `
 ${tiles([unit, kr(actual), esc(d.name)], ["Effektivitetsscore", pct(100 * ref.ratio), "Referanse delt på faktisk kostnad, maks 100 %"], ["Teoretisk årsavvik", kr(gap), "Ved samme målte produksjon"])}
 <div class="split">${panel(
   `<h2>Faktisk kostnad og referanse</h2>${bars([
     [esc(d.name), actual, kr(actual)],
     ["DEA-referanse", ref.reference, kr(ref.reference), true],
   ])}${hint("Referansen er den rimeligste vektede kombinasjonen av andre enheter som når begge nivåene. Et høyere referansetall gir null beregnet gap.")}${notice("Forskjellen er et modellresultat. Den kan ikke føres som en budsjettsparing.")}`,
 )}
 ${panel(`<h2>Hvem danner referansen?</h2>${bars(weights.map(([i, w]) => [link(href(i), peers[i].name), w, pct(100 * w)]))}${hint("Når én referanse utelates om gangen, ligger scoren mellom " + pct(100 * ref.ratio) + " og " + pct(100 * ref.high) + ". Dette er en følsomhetstest." + (ref.failed ? " Uten " + ref.failed + " av referansene kunne det ikke beregnes en løsning." : ""))}`)}</div>`;
  const clickable = rows.map(([i, t]) => [
    link(href(i), t.name),
    ref.weights?.[i] ? pct(100 * ref.weights[i]) : "–",
    ...format(t),
  ]);
  if (university || r)
    clickable.unshift([esc(d.name), "Valgt", ...format(university ? d : r)]);
  const more = university
    ? link("../index.html#resultater/" + k + "/2024/2025", "Åpne resultatmål")
    : link("../index.html#revisjon/kommune/" + k, "Se regnskap og historikk");
  return (
    heading("Effektivitetsfront · 2025", title, intro) +
    `<div class="line">${controls}${hint(`Referanse beregnet for ${count} av ${Object.keys(index).length} enheter`)}</div>` +
    details +
    panel(
      `<div class="line"><h2>Grunnlag og vekter</h2>${actions(file, more)}</div>${table(["Enhet", "Vekt", ...titles], clickable, [0])}${hint(warning + " " + (university ? "Kilder · " + link(d.sources[0], "DBH") + " og " + link("https://statsregnskapet.dfo.no/last-ned", "DFØ") : "KOSTRA · " + d.sources.map((i) => link("https://www.ssb.no/statbank/table/" + i + "/", i)).join(" · ")))}`,
    )
  );
}

function historical(d, id, rate) {
  const types = {
    drift: "Produktivitetsvekst i staten",
    dogn: "Fast døgnpris fra 2017",
    front: "Kommunene nærmer seg fronten",
    ledere: "Ledere i takt med øvrige ansatte",
  };
  const mode = Object.hasOwn(types, id) ? id : "drift";
  const state = mode === "drift",
    money = mode !== "ledere";
  const rows =
    mode === "front"
      ? d.frontier.map(([y, x, z]) => [y, x, x - ((x - z) * (y - 2021)) / 4])
      : state
        ? budgetLab.history(d.operations, rate)
        : mode === "dogn"
          ? d.care
          : d.leaders;
  const format = money ? kr : (x) => fmt(x, 1);
  const unit = money ? "mrd. 2025-kroner" : "ledere";
  const scale = money ? 1e9 : 1;
  const note =
    mode === "front"
      ? `Samme ${d.matched.length} kommuner hvert år. For hvert år beregnes en ny lokal DEA-front. Andelen av avstanden som lukkes øker fra null i 2021 til 100 % i 2025, i trinn på 25 prosentpoeng. Tjenestevolum og de to oppfølgingsmålene holdes på årets målte nivå. Dette er en hypotetisk yttergrense for dette utvalget.`
      : state
        ? "Vi tar utgangspunkt i regnskapsførte statlige driftsutgifter på post 01–29. Hvert år deles de faktiske utgiftene på den valgte, akkumulerte produktivitetsfaktoren. Dette forutsetter uendret produksjon og kommer i tillegg til faktiske forbedringer."
        : mode === "dogn"
          ? `Faktiske oppholdsdøgn hvert år prises med hver kommunes egen døgnpris fra 2017. Utvalget har ${d.towns.length} kommuner med sammenhengende data. Kommuner med brudd, inkludert Molde, er utelatt.`
          : `Antall ledere hvis forholdet mellom ledere og øvrige ansatte i ${d.agencies.length} statlige virksomheter var uendret fra 2023. Ledere er personer, og tallene kan ikke uten videre omregnes til administrative årsverk eller lønnsutgifter.`;
  const total = rows.reduce((s, [, x, y]) => s + x - y, 0);
  const [end, x, y] = rows.at(-1);
  const cols = [
    "År",
    money ? "Faktisk · 2025-kr" : "Ledere",
    "Alternativ",
    "Årsavvik",
    "Akkumulert",
  ];
  let running = 0;
  const lines = rows.map(([y, x, z]) => [y, x, z, x - z, (running += x - z)]);
  download = [
    "historikk-" + mode,
    cols,
    lines,
    { mode, rate: state ? rate : null, rows: lines, columns: cols },
  ];
  return (
    heading(
      "Kontrafaktisk analyse",
      "Hva om utviklingen var annerledes?",
      "Sammenlign regnskapet med en alternativ bane. Positive avvik betyr at det faktiske nivået var høyere.",
    ) +
    `<div class="filters">${select("history", "Forutsetning", Object.entries(types), mode)}${
      state
        ? select(
            "growth",
            "Ekstra årlig produktivitet",
            [0, 0.25, 0.5, 1, 1.5, 2, 3].map((v) => [v, pct(v)]),
            rate,
          )
        : ""
    }</div>` +
    tiles(
      [
        "Årsavvik " + end,
        format(x - y),
        state ? pct(rate) + " ekstra årlig" : types[mode],
      ],
      [
        "Akkumulert",
        format(total),
        rows[0][0] +
          "–" +
          end +
          (money ? "" : " · lederår ved årlige målepunkter"),
      ],
      ["Alternativt nivå " + end, format(y), "Faktisk " + format(x)],
    ) +
    panel(
      `<div class="line"><h2>${types[mode]}</h2>${actions("historikk.json")}</div>${trend(
        rows.map(([t, a, b]) => [t, a / scale, b / scale]),
        unit,
      )}${notice(note)}${hint("En hypotetisk forskjell er ingen dokumentert innsparing. Ulike baner må vurderes hver for seg.")}${table(
        cols,
        lines.map(([y, ...v]) => [y, ...v.map((j) => format(j))]),
      )}${hint(state ? "Kilde · Meld. St. 3, utgiftsposter 01–29 innenfor prosjektets avgrensning. KPI fra SSB. Endret organisering og oppgaver kan påvirke serien." : money ? "Kilde · SSB 12367 og 12292 · KOSTRA funksjon 253." : "Kilde · SSB 12827. Antall personer, ikke stillingsprosent.")}`,
    )
  );
}
const areas = {
  TOTAL: "Hele offentlig forvaltning",
  GF01: "Alminnelig offentlig tjenesteyting",
  GF02: "Forsvar",
  GF03: "Offentlig orden og sikkerhet",
  GF0301: "Politi",
  GF04: "Næringsøkonomiske formål",
  GF0405: "Transport",
  GF05: "Miljøvern",
  GF06: "Bolig og nærmiljø",
  GF07: "Helse",
  GF08: "Kultur, fritid og religion",
  GF09: "Utdanning",
  GF10: "Sosial beskyttelse",
};
const countries = { NO: "Norge", SE: "Sverige", DK: "Danmark", FI: "Finland" };
function north(d, field, time, measure) {
  const code = Object.hasOwn(areas, field) ? field : "TOTAL";
  const y =
    Object.hasOwn(d.series, time) && +time <= d.latest
      ? time
      : String(d.latest);
  const per = measure !== "percent",
    key = per ? "pps" : "percent",
    unit = per ? "PPS per innbygger" : "% av BNP";
  const format = per ? (v) => fmt(v) : pct;
  const data = d.series[y];
  function pair(t) {
    const series = d.series[t];
    const no = series.NO.areas[code]?.[key];
    const other = ["SE", "FI", "DK"]
      .map((k) => series[k].areas[code]?.[key])
      .filter(Number.isFinite)
      .sort((x, y) => x - y);
    return [+t, no, other.length === 3 ? other[1] : null];
  }
  const years = Object.keys(d.series).filter((t) => +t <= +y);
  const series = years.map(pair);
  const [, x, z] = pair(y);
  const diff = Number.isFinite(x) && Number.isFinite(z) ? x - z : null;
  const alt =
    per && diff !== null && x > 0
      ? (data.NO.areas[code].million * 1e6 * z) / x
      : null;
  const headers = [
    "Land",
    unit,
    "65+ (%)",
    "Venteliste (%)",
    "Elever per lærer",
    "Drap per 100 000",
    "Ansatte O / 1 000",
    "Lønn O (PPS)",
    "Statuskoder",
  ];
  const compare = Object.entries(countries).map(([k, name]) => {
    const v = data[k],
      f = v.flags;
    return [
      name,
      v.areas[code]?.[key],
      v.seniors,
      v.waiting,
      v.pupils,
      v.homicide,
      v.administration,
      v.pay,
      [
        ...new Set(
          [
            f[code + (per ? "" : "Percent")],
            f.seniors,
            f.waiting,
            f.pupils,
            f.homicide,
            f.employees,
            f.wage,
            f.population,
            f.ppsGDP,
            f.gdp,
          ].filter(Boolean),
        ),
      ].join(", "),
    ];
  });
  download = [
    "norden-" + code + "-" + y,
    ["År", "Område", ...headers],
    compare.map((v) => [y, code, ...v]),
    { year: y, code, unit, data, history: series, sources: d.sources },
  ];
  const selectors = `<div class="filters">${select("area", "Offentlig formål", Object.entries(areas), code)}${select(
    "period",
    "År",
    Object.keys(d.series)
      .filter((t) => +t <= d.latest)
      .reverse()
      .map((t) => [t, t]),
    y,
  )}${select(
    "measure",
    "Utgiftsmål",
    [
      ["pps", "Kjøpekraft per innbygger"],
      ["percent", "Andel av BNP"],
    ],
    key,
  )}</div>`;
  return (
    heading(
      "Nordisk sammenligning · Eurostat",
      "Norge og nabolandene",
      "Statsforvaltningen og kommunene inngår i samlet offentlig forvaltning. Referansen er medianen av Sverige, Danmark og Finland i samme år.",
    ) +
    selectors +
    tiles(
      ["Norge · " + y, format(x), unit],
      ["Nordisk referanse", format(z), "Uten Norge"],
      [
        per ? "Norsk utgift ved referansen" : "Forskjell fra referansen",
        per ? kr(alt) : diff == null ? "–" : fmt(diff, 1) + " prosentpoeng",
        per
          ? "Faktisk " + kr(data.NO.areas[code]?.million * 1e6)
          : "Andeler av nasjonalt BNP",
      ],
    ) +
    `<div class="split">${panel(`<h2>${areas[code]}</h2>${trend(series, unit, ["Norge", "Median uten Norge"])}${hint(per ? "PPS er kjøpekraftsstandard i løpende priser. Bruk denne serien til å sammenligne land innen samme år." : "Norsk BNP omfatter petroleumsvirksomhet. Endret oljepris kan flytte andelen uten at tjenestene endres.")}`)}${panel(`<h2>Ressursbruk i ${y}</h2>${bars(compare.map((r) => [r[0], r[1], format(r[1]), r[0] !== "Norge"]))}${hint(unit + " · COFOG " + code)}`)}</div>` +
    panel(`<div class="line"><h2>Hva kan påvirke forskjellene?</h2>${actions("norden.json")}</div>${table(
      headers,
      compare.map(([n, v, a, b, c, h, j, s, f]) => [
        n,
        format(v),
        pct(a),
        pct(b),
        fmt(c, 1),
        fmt(h, 2),
        fmt(j, 2),
        fmt(s),
        esc(f) || "–",
      ]),
      [0],
    )}
 ${hint("Venteliste er andelen fra 16 år med selvrapportert udekket behov for medisinsk undersøkelse på grunn av venteliste. Elever per lærer gjelder barnetrinnet. Drap er politiregistrerte forsettlige drap. Næring O omfatter offentlig administrasjon, forsvar og obligatorisk trygd. Lønn er per ansatt, ikke per årsverk. Statuskoder gjelder én eller flere serier i raden.")}
 ${notice("Referansebeløpet skalerer faktisk norsk utgift med forholdet mellom median og norsk PPS per innbygger. Alder, lønn, organisering og tjenestekvalitet vises som bakgrunn der tall finnes. De er ikke statistisk korrigert. Beløpet er ingen anbefaling om kutt.")}
 <details><summary>Kilder og statuskoder</summary>${hint("b · seriebrudd, p · foreløpig, e · estimert, d · definisjonsavvik, u · lav pålitelighet. Se eksporten for koder per serie. Manglende tall er markert med strek.")}${Object.entries(
   d.sources,
 )
   .map(
     ([k, [u, t]]) =>
       `<p>${link("https://ec.europa.eu/eurostat/databrowser/view/" + k + "/default/table", k)} · ${link(u, "JSON-stat")} · ${esc(t.slice(0, 10))}</p>`,
   )
   .join("")}</details>`)
  );
}

const targets = [25, 50, 100, 200, 400, 800];
function calculator(d, goal, serial) {
  const entries = Object.entries(budgetLab.settings);
  const values = (serial || "").split(",");
  const state = Object.fromEntries(
    entries.map(([key, [, max, step, v]], i) => [
      key,
      values[i] && Number.isFinite(+values[i])
        ? Math.max(0, Math.min(max, Math.round(+values[i] / step) * step))
        : v,
    ]),
  );
  const target = targets.includes(+goal) ? +goal : 25;
  const fields = entries.map(
    ([key, [text, max, step]]) =>
      `<label class="rate"><span>${text}<small>${d.values[key] ? kr(d.values[key]) + " i 2025" : { transition: "Andel av årlig brutto", tax: "Andel av lønnskuttet", productivity: "Produksjon per årsverk", uncertainty: "Følsomhet begge veier" }[key]}</small></span><input type="range" min="0" max="${max}" step="${step}" id="${key}" value="${state[key]}"><output for="${key}">${pct(state[key])}</output></label>`,
  );
  return (
    heading(
      "Digital budsjettmodell · 2025-kroner",
      "Hva kreves for å nå målet?",
      "Velg et årlig nettomål og juster tiltakene. Beløpene beregnes fra utvalgte deler av statsregnskapet for 2025. Modellen fyller aldri inn et kutt for å nå målet.",
    ) +
    `<div class="line"><div class="pills">${targets.map((n) => `<a class="${n === target ? "active" : ""}" data-goal="${n}" href="#modell/${n}/${Object.values(state).join(",")}">${n} mrd.</a>`).join("")}</div><button id="reset">Nullstill tiltak</button></div>
 <div class="split" style="margin-top:16px">
 ${panel(`<h2>Endring i ressursbruk</h2>${hint("Alle spaker angir kutt fra dagens beløp. Grensene er regneeksempler, ikke mulighetsanslag.")}${fields.slice(0, 3).join("")}<h3>Politiske endringer</h3>${fields.slice(3, 6).join("")}<h3>Forutsetninger</h3>${fields.slice(6).join("")}${hint("Omstilling og skattebortfall står på null inntil du angir egne antakelser. Netto er bare fratrukket kostnadene du har valgt.")}`)}
 <div id="scenario" data-target="${target}"></div></div>
 <div id="projection"></div>
 ${panel(`<h2>Hva inngår i beregningen?</h2>${hint("Kontantregnskap uten lånetransaksjoner og petroleumsvirksomhet etter prosjektets avgrensning. Utvalgte utgiftsgrupper er gjensidig adskilt. Overføringer inkluderer blant annet ytelser og tilskudd. Et kutt kan flytte kostnader til mottakeren.")}
 ${select("ledger", "Vis kontoer eller poster", [["", "Velg utgiftsgruppe"], ...Object.keys(d.values).map((k) => [k, budgetLab.settings[k][0]])], "")}<div id="postRows"></div>${hint(link(d.source, "Meld. St. 3") + " · " + link("https://statsregnskapet.dfo.no/last-ned", "DFØ") + " · " + link("https://www.ssb.no/statbank/table/12623/", "SSB 12623"))}`)}`
  );
}
function simulate(d, writeUrl) {
  const keys = Object.keys(budgetLab.settings);
  const s = Object.fromEntries(keys.map((k) => [k, Number(el(k).value)]));
  const target = Number(el("scenario").dataset.target);
  for (const k of keys)
    document.querySelector('output[for="' + k + '"]').textContent = pct(s[k]);
  const result = budgetLab.project(d, s, target);
  const {
    effects,
    annual,
    gross,
    tax,
    once,
    capacity,
    fte,
    scenario,
    missing,
  } = result;
  const path = "#modell/" + target + "/" + Object.values(s).join(",");
  if (writeUrl) window.history.replaceState(null, "", path);
  for (const b of document.querySelectorAll("[data-goal]"))
    b.href = "#modell/" + b.dataset.goal + "/" + Object.values(s).join(",");
  const policies = effects.transfer + effects.municipal + effects.investment;
  const status =
    missing > 0 ? kr(missing) + " gjenstår" : "Målet er nådd i regneeksemplet";
  el("scenario").innerHTML = panel(
    `<div class="kicker">Årlig mål · ${target} mrd. kr</div>${tiles(["Årlig netto", kr(annual), status], ["Brutto", kr(gross), "Herav " + kr(policies) + " i investeringer og overføringer"], ["Første år", kr(annual - once), "Omstilling " + kr(once) + " · skatt " + kr(tax)])}<div class="labTrack"><i style="width:${Math.min(100, annual / (target * 1e7))}%"></i></div>${hint("Deler du nettadressen, følger valgene med.")}${notice(policies ? "Tiltakene omfatter politiske kutt. Konsekvensene for ytelser, mottakere og investeringer må utredes." : gross ? "Ingen uendret tjenestekvalitet er dokumentert. Undersøk kapasitet og leveranser før du vurderer tiltakene som effektivisering." : "Ingen tiltak valgt.")}`,
  );
  const cols = ["År", "Netto, kr", "Lav bane, kr", "Høy bane, kr"];
  download = [
    "budsjettmodell",
    cols,
    scenario.map((r) => r.map(Math.round)),
    { targetBillion: target, base: d, settings: s, result },
  ];
  el("projection").innerHTML =
    panel(`<div class="line"><h2>Virkning over tid</h2>${actions("scenario.json")}</div>
 ${tiles(["Årsverk i regneeksemplet", fmt(fte, 0), "Reduksjon av " + fmt(d.fte) + " avtalte årsverk"], ["Beregnet kapasitet", pct(capacity), "Endring fra lønn og produktivitet alene"], ["Årlig skattebortfall", kr(tax), "Egen forutsetning om lønn"])}
 ${table(
   ["Etter", "Netto samlet", "Lav bane", "Høy bane"],
   scenario.map(([t, ...v]) => [t + " år", ...v.map(kr)]),
 )}
 ${hint("Fast årlig virkning fra første år og engangskostnad i år én. Ingen diskontering. Følsomheten skalerer årlig netto opp og ned, uten å endre omstillingskostnaden. Dette er ikke et statistisk intervall.")}
 <details><summary>Fordeling av tiltak og modellbegrensninger</summary>${table(
   ["Gruppe", "Utgangspunkt", "Reduksjon"],
   Object.entries(effects).map(([k, v]) => [
     budgetLab.settings[k][0],
     kr(d.values[k]),
     kr(v),
   ]),
 )}
 ${hint("Samme prosentvise endring i lønn og årsverk er forutsatt. Kapasitet beregnes som andel gjenværende årsverk ganger produktivitet per årsverk. Dette er ikke en prognose for oppsigelser, skatteinntekter eller tjenestekvalitet. Kjøp, flytting av oppgaver, lønnsmiks og følger for brukerne kan endre resultatet. Produktivitetsvekst gir ikke en ekstra innsparing.")}</details>`);
}
function archive(d) {
  const entries = Object.entries(d.files || {});
  download = ["api", ["Fil", "SHA-256"], entries, d];
  return (
    heading(
      "GitHub Pages · GitHub Releases",
      "Åpne data og versjoner",
      "Filene hentes fra dette GitHub-prosjektet. JSON-endepunktene kan leses uten nøkkel eller innlogging. Hver publisert versjon har kontrollsummer.",
    ) +
    panel(`<div class="line"><h2>Datasett ${esc(d.version)}</h2>${actions("index.json", link("https://github.com/KomHeim/Statsbudsjett-sammenligning/releases", "GitHub Releases ↗"))}</div>${hint("Årsfilene har beløp i kroner. For kommuner ligger historikken i series. ID følger kommunenummeret i 2025. Sjekk historisk kode før du kobler mot andre kilder.")}
 ${table(
   ["Utvalg", "JSON"],
   [
     ["Molde", "kommuner/1506/2025.json"],
     ["NAV", "virksomheter/889640782/2025.json"],
     ["Statsregnskap", "statsregnskap/2025.json"],
     ["Nordiske serier", "norden.json"],
     ["Alle filene", "index.json"],
   ].map(([title, file]) => [title, link("../api/" + file, "api/" + file)]),
 )}
 ${hint("Arkivet inneholder årspartisjonerte Parquet-filer, kildeuttrekk, JSON og en oversikt over endrede filer. Filene blander ulike mål og aggregeringsnivåer. Filtrer på measure, basis og unit før summering.")}${
   entries.length
     ? `<details><summary>Vis ${entries.length} filer og SHA-256</summary>${table(
         ["Datasett", "Kontrollsum"],
         entries.map(([k, h]) => [link("../api/" + k, k), h]),
       )}</details>`
     : hint("Åpne den publiserte versjonen for full filoversikt.")
 }`)
  );
}
let scenarioData;
const routes = [
  "kommune",
  "universitet",
  "historikk",
  "norden",
  "modell",
  "data",
];
async function render() {
  const ticket = ++active;
  const [path, id, b, c] = location.hash.slice(1).split("/");
  const tab = routes.includes(path) ? path : "kommune";
  for (const a of el("views").children)
    a.setAttribute("aria-current", a.hash === "#" + tab ? "page" : "false");
  screenBox.setAttribute("aria-busy", "true");
  try {
    let content;
    if (tab === "kommune" || tab === "universitet")
      content = await efficiency(tab === "universitet", id);
    if (tab === "historikk")
      content = historical(
        await get("historikk.json"),
        id,
        [0, 0.25, 0.5, 1, 1.5, 2, 3].includes(Number(b)) ? Number(b) : 1,
      );
    if (tab === "norden") content = north(await get("norden.json"), id, b, c);
    if (tab === "modell") {
      scenarioData = await get("scenario.json");
      content = calculator(scenarioData, id, b);
    }
    if (tab === "data") content = archive(await get("index.json"));
    if (ticket !== active) return;
    screenBox.innerHTML = content;
    screenBox.dataset.route = location.hash;
    if (tab === "modell") simulate(scenarioData, false);
    if (el("unit"))
      el("unit").onchange = (e) => (location.hash = tab + "/" + e.target.value);
    if (el("history"))
      el("history").onchange = (e) =>
        (location.hash = "historikk/" + e.target.value);
    if (el("growth"))
      el("growth").onchange = (e) =>
        (location.hash = "historikk/drift/" + e.target.value);
    if (el("area"))
      for (const k of ["area", "period", "measure"])
        el(k).onchange = () =>
          (location.hash = [
            "norden",
            el("area").value,
            el("period").value,
            el("measure").value,
          ].join("/"));
    document.title =
      screenBox.querySelector("h1").textContent + " · Statsbudsjettet";
  } catch (error) {
    if (ticket === active) {
      console.error(error);
      screenBox.innerHTML = notice(
        "Kunne ikke hente datasettet. Prøv å laste siden på nytt.",
      );
    }
  } finally {
    if (ticket === active) screenBox.removeAttribute("aria-busy");
  }
}
screenBox.oninput = (e) => {
  if (e.target.type === "range") simulate(scenarioData, true);
};
screenBox.onclick = (e) => {
  const id = e.target.id;
  if (id === "csv" || id === "json") exportData(id);
  if (id === "reset") {
    location.hash = "modell/" + el("scenario").dataset.target;
    render();
  }
};
screenBox.onchange = async (e) => {
  if (e.target.id !== "ledger") return;
  const k = e.target.value,
    slot = el("postRows");
  slot.textContent = "";
  if (!k) return;
  try {
    const rows = await get("grunnlag/" + k + ".json");
    if (el("ledger")?.value === k)
      slot.innerHTML =
        hint(
          "Summen av " + rows.length + " rader · " + kr(scenarioData.values[k]),
        ) +
        table(
          ["Kode", "Grunnlag", "Kroner"],
          rows.map(([id, name, n]) => [esc(id), esc(name), fmt(n, 2)]),
        );
  } catch {
    slot.textContent = "Klarte ikke hente underliggende poster.";
  }
};
window.addEventListener("hashchange", render);
render();
