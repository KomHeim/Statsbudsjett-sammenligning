"use strict";
const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  fmt = (v, d = 1) =>
    Number.isFinite(v)
      ? v.toLocaleString("nb-NO", { maximumFractionDigits: d })
      : "–",
  pct = (v) => (Number.isFinite(v) ? fmt(v) + " %" : "–"),
  delta = (v) => (v > 0 ? "+" + pct(v) : pct(v)),
  money = (v) =>
    !Number.isFinite(v)
      ? "–"
      : Math.abs(v) >= 1e9
        ? fmt(v / 1e9, 2) + " mrd."
        : Math.abs(v) >= 1e6
          ? fmt(v / 1e6, 2) + " mill."
          : fmt(v, 0) + " kr",
  entries = Object.entries,
  link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`,
  old = (slug, label) => link("../index.html#" + slug, label),
  lab = (slug, label) => link("../analyse/index.html#" + slug, label),
  audit = (slug, label) => old("revisjon/" + slug, label),
  menu = (...items) => `<div class="actions">${items.join("")}</div>`,
  tip = (t) => `<p class="tip">${t}</p>`,
  empty = tip("Ingen sammenlignbare treff i utvalget."),
  panel = (title, body, more = "") =>
    `<section><div class="line"><h2>${title}</h2>${more}</div>${body}</section>`,
  hero = (title, note = "", tag = "Norge · 2025") =>
    `<div class="intro"><small>${esc(tag)}</small><h1>${esc(title)}</h1>${note ? tip(note) : ""}</div>`,
  cards = (items) =>
    `<div class="cards">${items.map(([t, v, h, url]) => `<a href="${url}"><span>${t}</span><strong>${v}</strong><span>${h} ↗</span></a>`).join("")}</div>`,
  table = (heads, rows) =>
    rows.length
      ? `<div class="scroll"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : empty,
  select = (id, options, value, label) =>
    `<label>${label} <select id="${id}">${options.map(([k, n]) => `<option value="${esc(k)}" ${value === k ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`,
  method = link(
    "https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/OVERSIKT.md",
    "Metode og kilder ↗",
  ),
  agency = (k) => link("#etat/" + k, D.entities[k].name),
  municipal = (k) => link("#kommune/day/" + k, D.towns[k].name),
  areas = {
    inflation: "Prisvekst",
    fte: "Endring i årsverk",
    rate: "Reallønn per årsverk inkl. overtid",
    consulting: "Konsulentkjøp utover KPI",
    residual: "Øvrig realendring",
  },
  change = (a, b) => (a > 0 && b != null ? 100 * (b / a - 1) : null),
  byName = ([, a], [, b]) => a.name.localeCompare(b.name, "nb"),
  past = (e, y) =>
    e.years[y]?.basis === e.years[y - 1]?.basis
      ? change(e.years[y - 1]?.real, e.years[y]?.real)
      : null,
  score = (v) =>
    v == null ? "–" : `<span class="score" style="--score:${v}%">${v}</span>`;
let D, orgs, searchRows, exportData;
function theme(dark) {
  document.documentElement.dataset.mode = dark ? "dark" : "light";
  $("theme").textContent = dark ? "Lys modus" : "Mørk modus";
}
theme(localStorage.getItem("mode") === "dark");
$("theme").onclick = () => {
  theme(document.documentElement.dataset.mode !== "dark");
  localStorage.setItem("mode", document.documentElement.dataset.mode);
};
function tree() {
  let groups = new Map();
  for (const [k, [name, , v, include]] of entries(D.posts)) {
    if (!include || !(v > 0)) continue;
    const ch = Math.floor(+k / 100),
      group = groups.get(ch) || { name, v: 0, top: 0 };
    if (v > group.top) {
      group.k = k;
      group.top = v;
      group.name = name;
    }
    group.v += v;
    groups.set(ch, group);
  }
  const list = [...groups.values()].sort((a, b) => b.v - a.v).slice(0, 12);
  const sum = (a) => a.reduce((s, r) => s + r.v, 0);
  function split(a, w, h) {
    if (a.length === 1) {
      const r = a[0];
      return `<a href="../index.html#budsjett/${r.k}" title="${esc(r.name)} · ${money(r.v)}" style="background:${["#154769", "#126b70", "#32639b", "#207766", "#38547a"][list.indexOf(r) % 5]}"><b>${esc(r.name)}</b><span>${fmt(r.v / 1e9, 1)}</span></a>`;
    }
    const total = sum(a);
    let j = 1;
    while (j < a.length - 1 && sum(a.slice(0, j)) < 0.43 * total) j++;
    const share = sum(a.slice(0, j)) / total;
    return `<div style="grid-template-${w > h ? "columns" : "rows"}:${share}fr ${1 - share}fr">${[
      a.slice(0, j),
      a.slice(j),
    ]
      .map((s, i) => {
        let r = i ? 1 - share : share;
        return split(s, w > h ? w * r : w, w > h ? h : h * r);
      })
      .join("")}</div>`;
  }
  return (
    `<div class="tree">${split(list, 560, 325)}</div>` +
    tip(
      "De 12 største kapitlene etter positive bevilgninger i saldert budsjett 2025. Arealet viser milliarder kroner. Klikk for største post.",
    ) +
    `<details><summary>Alle 12 kapitler i tabell</summary>${table(
      ["Kapittel", "Bevilget"],
      list.map((r) => [
        old("budsjett/" + r.k, Math.floor(r.k / 100) + " " + r.name),
        money(r.v),
      ]),
    )}</details>`
  );
}
function heat(list, years) {
  return (
    `<div class="scroll"><div class="heat" style="--n:${years.length}"><small>Drift · realvekst</small>${years.map((y) => `<span>${y}</span>`).join("")}${list
      .map(
        ([k, e]) =>
          agency(k) +
          years
            .map((y) => {
              let v = past(e, y);
              return `<a class="cell" href="#etat/${k}" title="${esc(e.name)} · ${y} · ${delta(v)}" style="--color:${v == null ? "var(--bg)" : v > 0 ? "#126c99" : "#ae5415"};--mix:${v == null ? 0 : Math.min(49, Math.abs(v) * 3 + 5)}%">${v == null ? "–" : fmt(Math.abs(v) < 0.5 ? 0 : v, 0) + "%"}</a>`;
            })
            .join(""),
      )
      .join("")}</div></div>` +
    tip(
      "Årlig endring i faste kroner. Blått viser økning, oransje viser nedgang. Kontantregnskap og SRS vises per virksomhet.",
    )
  );
}
function signals(rows) {
  return table(
    [
      "Observasjon",
      "Type",
      "År",
      "Beløpsgrunnlag",
      "Vesentlighet",
      "Stat. styrke",
      "Datadekning",
      "Prioritet",
    ],
    rows.map((f) => [
      audit("sak/" + f.id, f.name),
      D.labels[f.kind],
      f.year,
      money(f.amount) +
        "<br><span class='measure'>" +
        ({
          step: "Budsjettøkning",
          output: "Økt drift",
          gap: "Hele driften",
          activity: "Hele driften",
          dec: "Over referanse",
          current: "Økt drift",
          peer: "Institusjonsdrift",
          consult: "Konsulentkjøp",
        }[f.kind] || "") +
        "</span>",
      score(f.money),
      score(f.signal),
      score(f.quality),
      score(f.priority),
    ]),
  );
}
const caveat =
  "Skala 0–100. Statistisk styrke vises bare der robust z-verdi finnes. Beløp kan være hele driften, kjøp eller avvik. Unngå summering. Klikk på navnet for beregning, kilder og innsyn.";
function dashboard() {
  const t = D.totals,
    f = D.findings.filter((r) => r.year >= 2025);
  const list = orgs
    .filter(([, e]) => e.years[2025])
    .sort((a, b) => b[1].years[2025].real - a[1].years[2025].real);
  return (
    hero(
      "Hvor går pengene?",
      "Statsregnskap uten olje, fond og lån. Siste hele regnskapsår er 2025. Utvalgte observasjoner dekker " +
        D.months +
        " måneder i " +
        D.latest +
        ".",
      "Nasjonal oversikt · " +
        D.history[0].date +
        " · Revisjonsdata " +
        D.updated,
    ) +
    cards([
      [
        "Regnskapsførte utgifter",
        money(t[2025].r),
        "Regnskap 2025",
        "#budsjett/2025/ut//kjerne",
      ],
      [
        "Realvekst i utgifter",
        delta(t.growth),
        "2024–2025 · KPI",
        "../analyse/index.html#historikk",
      ],
      [
        "Statlige virksomheter",
        list.length,
        "Med driftstall for 2025",
        "#stat",
      ],
      ["Observasjoner", f.length, "2025 og hittil i 2026", "#kontroll"],
    ]) +
    menu(
      link("#sjekk","Hva bør undersøkes?"),
      link("#budsjett/2025/ut", "Budsjettløp"),
      old("budsjett", "Budsjett og regnskap"),
      link("#resultat", "Tjenestemål"),
      link("#historikk", "Tjenester over tid"),
      old("kommuner", "Kommuner"),
      audit("strom", "Pengestrømmer"),
      lab("kommune", "Effektivitet"),
      lab("modell", "Budsjettmodell"),
      lab("norden", "Norden"),
      lab("data", "Data og API"),
    ) +
    `<div class="duo">${panel("Statsbudsjettet", tree(), old("budsjett", "Alle poster →"))}${panel("Største virksomheter", heat(list.slice(0, 10), [2021, 2022, 2023, 2024, 2025]), link("#stat", "Alle →"))}</div>` +
    `<aside>${link("#rapport", "Ukesrapport · " + D.history[0].id + " →")} ${esc(D.history[0].summary)}</aside>` +
    panel(
      "Prioriterte kontroller",
      tip(caveat) + signals(f.slice(0, 6)),
      link("#kontroll", "Topp 50 →"),
    ) +
    `<div class="duo">${panel("Økt drift · hva skjedde med tjenestene?", preview(), link("#resultat", "Alle mål →"))}${panel("Størst øvrig kostnadsvekst", residual(5), link("#stat", "Fordeling →"))}</div>` +
    tip(
      "Kilder for oversikten er DFØ, Finansdepartementet, SSB og etatenes rapportering. " +
        method,
    )
  );
}
function residual(n) {
  return (
    table(
      ["Virksomhet", "Øvrig vekst"],
      orgs
        .filter(([, e]) => e.drivers?.residual > 0 && e.growth > 0)
        .sort((a, b) => b[1].drivers.residual - a[1].drivers.residual)
        .slice(0, n)
        .map(([k, e]) => [agency(k), money(e.drivers.residual)]),
    ) +
    tip(
      "2024–2025 etter KPI, lønn og konsulenter. Omfatter også husleie, andre innkjøp og mulige oppgaveendringer.",
    )
  );
}
function controls(kind, period, sort) {
  const rows = D.findings.filter(
    (f) =>
      (!D.labels[kind] || f.kind === kind) &&
      (period === "alle" || f.year >= 2025),
  );
  if (["money", "quality", "signal", "amount"].includes(sort))
    rows.sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1));
  exportData = rows;
  return (
    hero(
      "Hva bør undersøkes?",
      caveat + " " + method,
      "Kontroll · " + rows.length + " treff",
    ) +
    menu(
      select(
        "kind",
        [["alle", "Alle typer"], ...entries(D.labels)],
        kind,
        "Type",
      ),
      select(
        "period",
        [
          ["ny", "2025–2026"],
          ["alle", "Alle år"],
        ],
        period,
        "Periode",
      ),
      select(
        "sort",
        [
          ["priority", "Prioritet"],
          ["amount", "Beløp"],
          ["quality", "Dekning"],
          ["signal", "Statistisk styrke"],
        ],
        sort,
        "Sorter etter",
      ),
      downloads(),
    ) +
    panel(
      "Topp 50",
      signals(rows.slice(0, 50)),
      old("revisjon", "Hele registeret →"),
    ) +
    (rows.length > 50
      ? `<details><summary>Vis resterende ${rows.length - 50}</summary>${signals(rows.slice(50))}</details>`
      : "")
  );
}

function profile(k) {
  const e = D.entities[k],
    y = e.years[2025] || {},
    d = e.drivers,
    goals = D.goals.filter((x) => x.org === k),
    f = D.findings.filter((r) => r.key === k),
    b = D.buyers[k];
  const years = entries(e.years).reverse();
  const items = [
    [
      "Drift 2025",
      money(y.nominal),
      "Regnskapsgrunnlag",
      "../index.html#revisjon/etat/" + k,
    ],
    [
      "Realvekst",
      delta(e.growth),
      "2024–2025",
      "../index.html#resultater/" + k + "/2024/2025",
    ],
    [
      "Årsverk",
      fmt(y.n),
      fmt(y.leaders) + " ledere",
      "../index.html#bemanning/" + k + "/2024/2025",
    ],
    [
      "Konsulentkjøp",
      money(y.consult),
      pct(y.share) + " av drift",
      "../index.html#revisjon/kostnad/" + k,
    ],
  ];

  const max = d
    ? Math.max(1, ...Object.keys(areas).map((key) => Math.abs(d[key])))
    : 1;
  const drivers = d
    ? explainDrivers(d) +
      entries(areas)
        .map(
          ([field, t]) =>
            `<div class="driver"><span>${t}</span><div><i style="width:${(50 * Math.abs(d[field])) / max}%;${d[field] >= 0 ? "left:50%" : "right:50%;background:var(--orange)"}"></i></div><b>${money(d[field])}</b></div>`,
        )
        .join("") +
      tip(
        "Nominell endring " +
          money(d.diff) +
          ". Lønn per årsverk påvirkes også av overtid og sammensetning. Øvrig endring omfatter alle andre kostnader. Oppgaveendringer må undersøkes i kildene.",
      ) +
      method
    : tip(
        "Fordeling krever to hele kontantregnskap, lønn på drifts­poster, årsverk og konsulenttall.",
      );
  return (
    hero(e.name, esc(e.task), "Virksomhet · " + k) +
    (e.warning ? `<aside>${esc(e.warning)}</aside>` : "") +
    cards(items) +
    menu(
      link("#stat/" + k, "Sammenlign"),
      audit("etat/" + k, "Regnskapsdetaljer"),
      old("bemanning/" + k + "/2024/2025", "Bemanning"),
      old("resultater/" + k + "/2024/2025", "Resultater"),
      historyLink(k),
      link("#sjekk/21/state/2025/"+encodeURIComponent(e.name),"Undersøk drift"),
      audit("strom/" + k, "Pengestrømmer"),
      audit("leveranse/" + k, "Mål og resultater"),
      audit("kilder/" + k, "Dokumentsøk"),
    ) +
    `<div class="duo">${panel("Hva endret kostnadene i 2025?", drivers)}${panel(
      "Kjerneoppgaver · utvalgte mål",
      resultsNote(k) +
        table(
          ["Indikator og kilde", "2024", "2025", "Enhet"],
          e.metrics.map((m, i) => [
            (/^https?:/.test(m.src) ? link(m.src, m.name) : esc(m.name)) +
              `<br><span class="sign ${reviewData[k].normal.signs[i]}">${labelsBySign[reviewData[k].normal.signs[i]]}</span>`,
            fmt(m.values[2024], 2),
            fmt(m.values[2025], 2),
            esc(m.unit),
          ]),
        ) +
        tip(
          "Færre saker kan skyldes lavere etterspørsel. Se resultatsiden for utvikling og vurderinger.",
        ),
    )}</div>` +
    sourceBox(k) +
    panel(
      "Regnskap og bemanning",
      table(
        [
          "År",
          "Prinsipp",
          "Drift",
          "Realvekst",
          "Fastlønn",
          "Midlertidig",
          "Overtid",
          "Årsverk",
          "Ledere",
          "Konsulenter",
        ],
        years.map(([year, r]) => [
          year,
          r.basis === "cash" ? "Kontant" : "SRS",
          money(r.nominal),
          delta(past(e, +year)),
          money(r.f),
          money(r.m),
          money(r.o),
          fmt(r.n),
          fmt(r.leaders),
          money(r.consult),
        ]),
      ) +
        tip(
          "Løpende kroner fra DFØ. Lønnsseriene viser alle poster. Fordelingen over bruker bare lønn på driftsposter. Ledere telles i personer.",
        ),
    ) +
    (b
      ? panel("Kunngjorte kontrakter", network(k, b))
      : tip(
          "Ingen kjøperprofil med minst fem TED-tildelinger i 2025 i dette utvalget.",
        )) +
    (goals.length
      ? panel(
          "Dokumenterte mål og planer",
          table(
            ["Tiltak", "Plan", "Resultat", "Enhet", "Dato"],
            goals.map((r) => [
              audit("leveranse/" + k, r.name),
              fmt(r.plan),
              fmt(r.result),
              esc(r.unit),
              esc(r.date),
            ]),
          ),
        )
      : "") +
    panel(
      "Observasjoner og innsyn",
      signals(f) +
        tip("Åpne en observasjon for innsynsutkast. " + caveat) +
        table(
          ["Observasjon", "Først sett", "Antall rapporter"],
          entries(D.seen)
            .filter(([id]) => id.split("-")[1] === k)
            .map(([id, h]) => [
              link("#rapport/" + h[0], id),
              h.at(-1),
              h.length,
            ]),
        ),
    )
  );
}
function state(ids = "") {
  const keys = [
    ...new Set(ids.split(",").filter((k) => Object.hasOwn(D.entities, k))),
  ].slice(0, 5);
  const list = keys.map((k) => [k, D.entities[k]]);
  const options = orgs
    .filter(([k]) => !keys.includes(k))
    .map(([k, e]) => [k, e.name]);
  return (
    hero(
      "Virksomheter",
      "Velg opptil fem virksomheter. Sammenlign utvikling innen samme regnskapsprinsipp og vurder oppgaveendringer før du tolker forskjeller.",
      "Staten · DFØ · 2016–2025",
    ) +
    panel(
      "Sammenlign",
      menu(
        keys.length < 5
          ? select("add", [["", "Velg virksomhet"], ...options], "", "Legg til")
          : "",
        ...keys.map((k) =>
          link(
            "#stat/" + keys.filter((i) => i !== k).join(","),
            D.entities[k].name + " ×",
          ),
        ),
      ) +
        (list.length
          ? table(
              [
                "Profil",
                "Prinsipp",
                "Drift 2025",
                "Realvekst",
                "Årsverk",
                "Ledere",
                "Konsulentandel",
                "Tjenestemål",
              ],
              list.map(([k, e]) => {
                const y = e.years[2025];
                return [
                  agency(k),
                  y ? (y.basis === "srs" ? "SRS" : "Kontant") : "–",
                  money(y?.nominal),
                  delta(e.growth),
                  fmt(y?.n),
                  fmt(y?.leaders),
                  pct(y?.share),
                  verdict(k),
                ];
              }),
            ) +
            heat(list, [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025])
          : tip(
              "Åpne et navn i varmekartet for å se hvordan drift, lønn, årsverk og resultater har endret seg.",
            )),
    ) +
    `<div class="duo">${panel("Kostnader og tjenester", preview(), link("#resultat", "Alle mål →"))}${panel("Øvrig realvekst", residual(8) + `<details><summary>Vis hele listen</summary>${residual(500)}</details>`)}</div>` +
    panel(
      "Alle virksomheter",
      heat(
        [...orgs].sort(
          (a, b) =>
            (b[1].years[2025]?.real || 0) - (a[1].years[2025]?.real || 0),
        ),
        [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025],
      ),
      method,
    )
  );
}
const fields = {
  day: "Kroner per døgn",
  growth: "Realvekst per døgn (%)",
  exam: "Vurdert av lege (%)",
  doctor: "Legetimer per uke per beboer",
  gap: "Modellert kostnadsavstand (kr)",
};
function scatter(key) {
  const dots = entries(D.towns)
    .filter(
      ([, r]) =>
        Number.isFinite(r.day) &&
        Number.isFinite(r.exam) &&
        r.exam >= 0 &&
        r.exam <= 100,
    )
    .sort(([a], [b]) => Number(a === key) - Number(b === key));
  if (!dots.length) return empty;
  const max = Math.ceil(Math.max(...dots.map(([, r]) => r.day)) / 1000) * 1000;
  return (
    `<svg class="scatter" viewBox="0 0 510 290" aria-label="Kroner per døgn og andel vurdert av lege">${[0, 25, 50, 75, 100].map((y) => `<path d="M48 ${240 - y * 2.15}h425" stroke="var(--line)"/><text x="40" y="${245 - y * 2.15}" text-anchor="end">${y}%</text><text x="${48 + y * 4.25}" y="260" text-anchor="middle">${fmt((max * y) / 100, 0)}</text>`).join("")}<text x="265" y="285" text-anchor="middle">Kroner per døgn</text>${dots.map(([k, r]) => `<a href="#kommune/day/${k}"><circle cx="${48 + (r.day / max) * 425}" cy="${240 - r.exam * 2.15}" r="${k === key ? 7 : 4}" fill="${k === key ? "var(--orange)" : "var(--blue)"}" opacity="${k === key ? 1 : 0.6}"><title>${esc(r.name)} · ${fmt(r.day)} kr · ${pct(r.exam)}</title></circle></a>`).join("")}</svg>` +
    tip(
      "Y-aksen viser andel langtidsbeboere vurdert av lege. " +
        dots.length +
        " kommuner med begge tall. Dette ene prosessmålet sier lite om samlet kvalitet.",
    )
  );
}
function towns(field, key) {
  if (!Object.hasOwn(fields, field)) field = "day";
  if (!Object.hasOwn(D.towns, key)) key = "1506";
  const t = D.towns[key],
    layer = window.mapLayer,
    list = entries(D.towns).sort(byName),
    vals = list
      .map(([, r]) => r[field])
      .filter(Number.isFinite)
      .sort((a, b) => a - b),
    cuts = [0.2, 0.4, 0.6, 0.8].map((q) => vals[Math.floor(vals.length * q)]);
  const color = (v) =>
    v == null
      ? "var(--line)"
      : ["#c8e8ec", "#83c7cc", "#3c9baf", "#21668e", "#183860"][
          cuts.filter((x) => v > x).length
        ];
  const map = `<div id="map"><svg viewBox="-20 -20 ${layer.width + 40} ${layer.height + 40}" aria-label="Kommunekart">${[
    ...list,
  ]
    .sort(([a], [b]) => Number(a === key) - Number(b === key))
    .map(
      ([k, r]) =>
        `<a href="#kommune/${field}/${k}" tabindex="-1"><path fill-rule="evenodd" d="${layer.paths[k]}" fill="${key === k ? "var(--orange)" : color(r[field])}"><title>${esc(r.name)} · ${fmt(r[field], 2)}</title></path></a>`,
    )
    .join("")}</svg></div>`;
  return (
    hero(
      "Institusjonsomsorg",
      "KOSTRA · funksjon 253. Velg kommune på kartet eller i listen. Vekst sammenligner 2024 og 2025 i faste kroner.",
      "Kommuner · 2025",
    ) +
    menu(
      select(
        "town",
        list.map(([k, r]) => [k, r.name]),
        key,
        "Kommune",
      ),
      select("field", entries(fields), field, "Kartlag"),
      link("#sjekk/21/day/2025/"+encodeURIComponent(t.name),"Undersøk kostnader"),
      link("#historikk/kpr/" + key, "Omsorg over tid"), link("#historikk/ssb/" + key, "KOSTRA over tid"),
    ) +
    `<div class="duo">${panel(fields[field], map + `<div class="legend">${[...cuts, Infinity].map((c, i) => `<span><i style="background:${color(c)}"></i>${i === 4 ? "> " + fmt(cuts[3], 2) : "≤ " + fmt(c, 2)}</span>`).join("")}</div>` + tip("Oransje er valgt kommune. Grått betyr manglende data. Kartverket via " + link("https://github.com/robhop/fylker-og-kommuner", "robhop") + " · " + link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0") + ", forenklet 2024-kart."), '<button id="zoom">Forstørr valgt</button>')}<div>${panel(
      esc(t.name),
      table(
        ["Indikator", "2025"],
        entries(fields).map(([k, name]) => [name, fmt(t[k], 2)]),
      ) +
        tip(
          "Kostnadsavstanden er en teoretisk forskjell til sammenlignbare kommuner. Modellen forutsetter uendret produksjon og gir ingen garanti for besparelser.",
        ) +
        menu(
          lab("kommune/" + key, "Referansekommuner"),
          old("kommuner/" + key + "/2024/2025", "Regnskap og tjenester"),
          audit("kommune/" + key, "Revisjon"),
        ),
    )}${panel("Kostnad og legetilsyn", scatter(key))}</div></div>` +
    panel(
      "Kostnadsavstand i modellen",
      table(
        ["Kommune", "Kr/døgn", "Avstand", "Referanser"],
        list
          .filter(([, r]) => r.gap != null)
          .sort((a, b) => b[1].gap - a[1].gap)
          .slice(0, 10)
          .map(([k, r]) => [
            municipal(k),
            fmt(r.day),
            money(r.gap),
            lab("kommune/" + k, "Åpne modell"),
          ]),
      ) +
        tip(
          "De ti største modellavstandene. Verdiene kan påvirkes av oppgaver og behov som modellen ikke fanger opp.",
        ),
    )
  );
}
function network(k, b) {
  return (
    `<div class="network"><b>${audit("strom/" + k, b.name)}</b><div>${b.links.map(([n, v]) => `<div><span>${esc(n)}</span><b>${money(v)}</b><i style="width:${(100 * v) / b.total}%"></i></div>`).join("")}</div></div>` +
    tip(
      "Inntil fem største leverandører av " +
        b.size +
        " i TED-utvalget. Kontraktsverdier er ikke betalinger.",
    ) +
    audit("strom/" + k, "Vis flytdiagram og kunngjøringer →")
  );
}
function procurement(k) {
  const list = entries(D.buyers).sort((a, b) => b[1].share - a[1].share);
  if (!Object.hasOwn(D.buyers, k)) k = list[0]?.[0];
  if (!k) return empty;
  return (
    hero(
      "Leverandørkonsentrasjon",
      "Kjøpere med minst fem tildelinger i TED-utvalget. Rammeavtaler holdes utenfor. HHI går opp mot 10 000 når én leverandør står for det meste av kontraktsverdien.",
      "TED · 2025",
    ) +
    panel("Kjøper og leverandører", network(k, D.buyers[k])) +
    panel(
      "Største leverandørandel",
      table(
        [
          "Kjøper",
          "Tildelinger",
          "Verdi",
          "HHI",
          "Største leverandør",
          "Andel",
        ],
        list.map(([id, b]) => [
          link("#innkjop/" + id, b.name),
          b.n,
          money(b.total),
          fmt(b.hhi),
          esc(b.top),
          pct(b.share),
        ]),
      ),
      audit("strom", "Alle kilder →"),
    )
  );
}
function downloads() {
  return '<button data-save="json">JSON ↓</button><button data-save="csv">CSV ↓</button>';
}
function hypotheses(area) {
  const list = D.tests.filter((h) => !area || h.area === area);
  exportData = list;
  const stats = (r, n) =>
    r
      ? [
          r.n,
          fmt(r.rho, 3),
          r.ci.map((x) => fmt(x, 3)).join(" til "),
          fmt(r.p, 5),
          fmt(r.q, 5),
          fmt(r.sensitivity, 3),
        ]
      : [n, "–", "–", "–", "–", "–"];
  return (
    hero(
      "Følger tjenestene pengebruken?",
      D.tests.filter((t) => t.repeat).length +
        " av " +
        D.tests.length +
        " par hadde samme retning og q ≤ 0,05 i begge perioder. Vi tester endringer innen samme tjenesteområde. En sammenheng kan skyldes endrede behov, registrering eller andre forhold.",
      "Hypoteser · KOSTRA",
    ) +
    menu(
      select(
        "area",
        [
          ["", "Alle områder"],
          ...[...new Set(D.tests.map((t) => t.area))].map((x) => [x, x]),
        ],
        area,
        "Tjeneste",
      ),
      downloads(),
      method,
    ) +
    tip(
      "Åpne en rad for utvalg, usikkerhet og følsomhet uten små kommuner. ρ er rangkorrelasjon innen befolkningsgrupper. q tar høyde for alle testene. Beløpet viser samlet drift i 2025 i testutvalget. Det er ingen beregnet økonomisk effekt.",
    ) +
    list
      .map(
        (h) =>
          `<details><summary>${esc(h.area)} · ${esc(h.x)} × ${esc(h.label)}<span>${h.repeat ? "Gjentas" : "Ikke bekreftet"} · ρ ${fmt(h.early?.rho, 3)} → ${fmt(h.late?.rho, 3)}</span></summary>${table(
            [
              "År",
              "Antall",
              "ρ",
              "95 % intervall",
              "p",
              "q",
              "ρ ≥ 5 000 innb.",
            ],
            [
              ["2022–23", ...stats(h.early, h.earlyN)],
              ["2024–25", ...stats(h.late, h.lateN)],
            ],
          )}${tip("Driftsgrunnlag " + money(h.base) + " · " + link("https://www.ssb.no/statbank/table/" + h.table + "/", "SSB " + h.table) + " · " + esc(h.metric) + ". Minst 60 observasjoner og variasjon i begge mål kreves. Ingen årsaksslutning.")}</details>`,
      )
      .join("")
  );
}
function report(id) {
  const h = D.history.find((x) => x.id === id) || D.history[0],
    current = h.id === D.history[0].id;
  return (
    hero("Ukesrapport " + h.id, esc(h.summary), "Rapportdato · " + h.date) +
    menu(
      `<a href="../rapporter/${h.id}.md" download>Last ned rapport ↓</a><a href="../rapporter/${h.id}.json" download>Alle observasjoner og tester · JSON ↓</a>`,
      link("feed.xml", "RSS"),
      '<button id="print">Skriv ut</button>',
    ) +
    (current
      ? panel(
          "Endringer i kildetall og observasjoner",
          tip(
            "Utgått betyr at en rad ikke lenger er med. Det kan skyldes kildeendringer og dokumenterer ikke at en sak er løst. " +
              method,
          ) +
            (D.changes.length
              ? table(
                  ["Serie", "Type", "Nøkkel", "Før", "Nå"],
                  [...D.changes]
                    .sort(
                      (a, b) =>
                        Number(b.group === "Observasjon") -
                        Number(a.group === "Observasjon"),
                    )
                    .slice(0, 200)
                    .map((r) => [
                      r.group,
                      r.status,
                      esc(r.key),
                      r.before == null ? "–" : esc(JSON.stringify(r.before)),
                      r.after == null ? "–" : esc(JSON.stringify(r.after)),
                    ]),
                ) +
                tip(
                  "Inntil 200 endringer vises her. JSON-filen inneholder alle.",
                )
              : tip(
                  D.history.length === 1
                    ? "Endringshistorikken starter med denne rapporten."
                    : "Ingen endringer registrert.",
                )),
        ) +
        panel(
          "Ti prioriterte kontroller",
          signals(D.findings.slice(0, 10)) + tip(caveat),
        ) +
        panel(
          "Hypoteser",
          link(
            "#tester",
            D.tests.filter((t) => t.repeat).length +
              " av " +
              D.tests.length +
              " gjentatt i begge perioder →",
          ),
        )
      : tip(
          "Last ned den lagrede rapporten for å se tallene fra denne kjøringen.",
        )) +
    panel(
      "Rapportarkiv",
      table(
        ["Periode", "Dato", "Observasjoner", "Endringer", "Rapport"],
        D.history.map((x) => [
          link("#rapport/" + x.id, x.id),
          x.date,
          x.total,
          x === D.history.at(-1) ? "–" : x.changes,
          link("../rapporter/" + x.id + ".md", "Markdown"),
        ]),
      ),
    )
  );
}
function save(type) {
  const cell = (v) => {
    let s = typeof v === "object" ? JSON.stringify(v) : String(v ?? "");
    if (typeof v === "string" && /^[=+@\-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const keys = [...new Set(exportData.flatMap(Object.keys))];
  const payload =
    type === "json"
      ? JSON.stringify(exportData)
      : "\ufeff" +
        [keys, ...exportData.map((r) => keys.map((k) => r[k]))]
          .map((row) => row.map(cell).join(";"))
          .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([payload], {
      type: type === "json" ? "application/json" : "text/csv;charset=utf-8",
    }),
  );
  a.download = "analyse-" + D.history[0].id + "." + type;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function render() {
  let [slug, a, b, c] = location.hash.slice(1).split("/");
  const html =
    slug === "sjekk" ? checkShell() :
    slug === "historikk" ? historyShell() :
    slug === "resultat"
      ? resultView(a, b, c)
      : slug === "budsjett"
        ? budgetShell(a, b)
        : slug === "etat" && Object.hasOwn(D.entities, a)
          ? profile(a)
          : slug === "stat"
            ? state(a)
            : slug === "kommune"
              ? towns(a, b)
              : slug === "kontroll"
                ? controls(a, b, c)
                : slug === "innkjop"
                  ? procurement(a)
                  : slug === "rapport"
                    ? report(a)
                    : slug === "tester"
                      ? hypotheses(
                          [...new Set(D.tests.map((t) => t.area))].find(
                            (v) => encodeURIComponent(v) === a,
                          ),
                        )
                      : dashboard();
  $("main").innerHTML = html;
  bindResults();
  bindStages(c);
  bindHistory();
  bindChecks();
  document.title =
    $("main").querySelector("h1")?.textContent + " · Offentlig ressursbruk";
  document
    .querySelectorAll("header nav a")
    .forEach((el) =>
      el.setAttribute(
        "aria-current",
        el.hash === "#" + (slug === "etat" ? "stat" : slug || "oversikt")
          ? "page"
          : "false",
      ),
    );
  $("matches").hidden = true;
  $("search").value = "";
  if ($("town")) {
    $("field").onchange = $("town").onchange = () =>
      (location.hash = "kommune/" + $("field").value + "/" + $("town").value);
    const svg = $("map").querySelector("svg"),
      box = svg.getAttribute("viewBox");
    $("zoom").onclick = () => {
      const p = svg.querySelector("a:last-child path").getBBox(),
        s = Math.max(150, p.width, p.height) * 1.6,
        zoom = svg.getAttribute("viewBox") === box;
      svg.setAttribute(
        "viewBox",
        zoom
          ? [p.x + (p.width - s) / 2, p.y + (p.height - s) / 2, s, s].join(" ")
          : box,
      );
      $("zoom").textContent = zoom ? "Hele landet" : "Forstørr valgt";
    };
  }
  if ($("add"))
    $("add").onchange = () => {
      const keys = (a || "")
        .split(",")
        .filter((k) => Object.hasOwn(D.entities, k));
      location.hash =
        "stat/" + [...new Set([...keys, $("add").value])].join(",");
    };
  if ($("kind"))
    $("kind").onchange =
      $("period").onchange =
      $("sort").onchange =
        () =>
          (location.hash = [
            "kontroll",
            $("kind").value,
            $("period").value,
            $("sort").value,
          ].join("/"));
  if ($("area"))
    $("area").onchange = () =>
      (location.hash = "tester/" + encodeURIComponent($("area").value));
  if ($("print")) $("print").onclick = () => window.print();
  document
    .querySelectorAll("[data-save]")
    .forEach((b) => (b.onclick = () => save(b.dataset.save)));
  window.scrollTo(0, 0);
}
function search() {
  const words = $("search").value.toLowerCase().trim().split(/\s+/),
    result = $("matches");
  if (!words[0]) {
    result.hidden = true;
    return;
  }
  const items = searchRows
    .filter(([t, url, s]) => words.every((w) => s.includes(w)))
    .slice(0, 20);
  result.innerHTML =
    items.map(([t, url]) => link(url, t)).join("") || tip("Ingen treff");
  result.hidden = false;
}
async function start() {
  D = await new Response(
    new Blob([
      Uint8Array.from(atob(window.monitorData), (x) => x.charCodeAt(0)),
    ])
      .stream()
      .pipeThrough(new DecompressionStream("gzip")),
  ).json();
  orgs = entries(D.entities).sort(byName);
  searchRows = [
    ...orgs.map(([k, e]) => [
      "Virksomhet · " + e.name,
      "#etat/" + k,
      k +
        " " +
        e.task +
        " " +
        reviewData[k].links
          .map((t) => [t.topic, t.summary, t.extract].join(" "))
          .join(" "),
    ]),
    ...entries(D.towns).map(([k, t]) => [
      "Kommune · " + t.name,
      "#kommune/day/" + k,
      k,
    ]),
    ...D.findings.map((f) => [
      D.labels[f.kind] + " · " + f.name + " · " + f.year,
      "../index.html#revisjon/sak/" + f.id,
      f.key,
    ]),
    ...entries(D.posts).map(([k, r]) => [
      "Post " + k + " · " + r[0] + " · " + (r[1] || ""),
      "../index.html#budsjett/" + k,
      k.padStart(6, "0"),
    ]),
    ...entries(D.buyers).flatMap(([k, r]) =>
      r.links.map(([n]) => [n + " · " + r.name, "#innkjop/" + k, k]),
    ),
    ...D.tests.map((t) => [
      t.area + " · " + t.label + " · " + t.x,
      "#tester/" + encodeURIComponent(t.area),
      t.table,
    ]),
  ].map(([t, url, s]) => [t, url, (t + " " + s).toLowerCase()]);
  $("search").oninput = $("search").onfocus = search;
  $("search").onkeydown = (e) => {
    if (e.key === "Enter") $("matches").querySelector("a")?.click();
    if (e.key === "Escape") $("matches").hidden = true;
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".finder") || e.target.closest("#matches a"))
      $("matches").hidden = true;
  });
  window.addEventListener("hashchange", render);
  render();
}
start().catch((e) => {
  console.error(e);
  $("main").textContent =
    "Kunne ikke åpne oversikten. Kontroller datafilene og bruk en oppdatert nettleser.";
});
