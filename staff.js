"use strict";
const workforce = (() => {
  const police = "915429785",
    all = "Hele politiet";
  let data,
    list,
    org = police,
    a = 2024,
    b = 2025,
    unit = all,
    job = -1,
    filter = "",
    sort = "n",
    onlySplit = false;
  const span = years.filter((y) => y >= 2016 && y <= 2025);
  const stats = "https://www.ssb.no/statbank/table/";
  const pod = "https://www.politiet.no/globalassets/";
  const payroll = (r) => r.f + r.m + r.o;
  const wage = (r) => (r.n ? (r.f + r.m) / r.n : null);
  const delta = (x, y) => (x != null && y != null ? y - x : null);
  function explain(x, y, f) {
    if (!x?.n || !y?.n || x.net !== y.net) return null;
    const pay = (x.f + x.m) * f;
    return [
      payroll(x) * (f - 1),
      (pay * (y.n - x.n)) / x.n,
      y.f + y.m - (pay * y.n) / x.n,
      y.o - x.o * f,
    ];
  }
  const num = (v, d = 0) => (v == null ? "–" : fmt(v, d));
  const sign = (v, d = 0) => (v == null ? "–" : plus(v) + fmt(v, d));
  const fixed = (id, y, area = all, type = -1) => {
    if (id !== police) return data.org[id].series[y]?.split;
    const r = data.police[area]?.[y];
    if (!r) return;
    return type < 0
      ? [0, 1, 2].map((i) => r[i] + r[i + 3] + r[i + 6])
      : r.slice(type * 3, type * 3 + 3);
  };
  function table(head, rows, label = "Årstall og endringer") {
    return `<div class="scroll" tabindex="0"><table aria-label="${esc(label)}"><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows
      .map(
        (r) =>
          `<tr><th scope="row">${r[0]}</th>${r
            .slice(1)
            .map((v) => `<td>${v}</td>`)
            .join("")}</tr>`,
      )
      .join("")}</tbody></table></div>`;
  }
  const card = (label, value, detail) =>
    `<div><small>${label}</small><b>${value}</b><small>${detail}</small></div>`;
  const color = (n, t) =>
    `<strong class="${n > 0 ? "plus" : n < 0 ? "minus" : ""}">${t}</strong>`;
  function bridge(x, y) {
    const f = cpi(b) / cpi(a),
      parts = explain(x, y, f);
    if (!parts)
      return "<p>Oppdelingen krever avtalte årsverk og samme regnskapsprinsipp i begge år.</p>";
    const max = Math.max(1, ...parts.map(Math.abs));
    const labels = [
      "Prisstigning (KPI)",
      "Endret antall årsverk",
      "Lønn per årsverk og sammensetning",
      "Overtid utover KPI",
    ];
    return `<h2>Hva forklarer endringen?</h2>
 <p class="hint">Beregnet fordeling av ${kr(payroll(y) - payroll(x), true)} kr i nominell endring. Lønn inkluderer overtid.</p>
 ${parts.map((v, i) => `<div class="wfbar"><span>${labels[i]}</span><div><i style="width:${(Math.abs(v) / max) * 50}%;${v < 0 ? "right:50%;background:var(--red)" : "left:50%"}"></i></div>${color(v, kr(v, true))}</div>`).join("")}
 <p class="wfcall">Etter prisvekst på ${fmt((f - 1) * 100)} % var endringen <b>${kr(payroll(y) - payroll(x) * f, true)} kr</b>. Med samme reelle lønnsutgift per årsverk som i ${a} ville endret bemanning alene gitt ${kr(parts[1], true)} kr.</p>
 <small>Lønn per årsverk er et gjennomsnitt uten overtid. Endret stillingsmiks, tillegg og etterbetaling kan påvirke tallet. Det viser ikke lønnsøkningen til den enkelte.</small>`;
  }
  function trend(series) {
    const keys = span.filter((y) => y <= b && series[y]),
      baseYear = keys.find((y) => series[y].n) ?? keys[0];
    if (!baseYear || baseYear === b) return "";
    const ys = span.filter((y) => y >= baseYear && y <= b);
    const sets = [
      ["Lønn inkl. overtid", "#0b7567", (r) => payroll(r)],
      ["Per årsverk", "#be5b25", wage],
      ["Avtalte årsverk", "#4856ac", (r) => r.n],
    ];
    const nums = sets.map(([label, col, fn], i) =>
      ys.map((y) => {
        const v = series[y] && fn(series[y]),
          base = fn(series[baseYear]);
        return v == null || !base
          ? null
          : (v / base) * 100 * (i === 2 ? 1 : cpi(baseYear) / cpi(y));
      }),
    );
    const flat = nums.flat().filter((v) => v != null);
    const lo = Math.floor(Math.min(...flat) / 5) * 5 - 1,
      hi = Math.ceil(Math.max(...flat) / 5) * 5 + 1;
    const X = (i) => 43 + (392 * i) / (ys.length - 1),
      Y = (v) => 156 - (130 * (v - lo)) / (hi - lo);
    return `<h2>Utvikling over tid</h2><p class="hint">${baseYear} = 100. Lønnsutgiftene er justert for KPI.</p>
 <div class="wflegend">${sets.map(([l, c], i) => `<span style="color:${c}">${["●", "◆", "■"][i]} ${l}</span>`).join("")}</div>
 <svg role="img" aria-label="Utvikling i lønnsutgifter og årsverk. Se årstall i tabellen nedenfor." viewBox="0 0 466 193">
 ${[hi, 100, lo]
   .filter((v) => v === 100 || Math.abs(Y(v) - Y(100)) > 17)
   .map(
     (v) =>
       `<text x="34" y="${Y(v) + 4}" text-anchor="end">${v}</text><path d="M40 ${Y(v)}H442" stroke="#d4dfdc"/>`,
   )
   .join("")}
 ${ys.map((y, i) => (i === ys.length - 1 || (i % 2 === 0 && i !== ys.length - 2) || i === 0 ? `<text x="${X(i)}" y="182" text-anchor="middle">${y}</text>` : "")).join("")}
 ${nums
   .map((vals, j) =>
     vals
       .map((v, i) => {
         if (v == null) return "";
         const col = sets[j][1];
         return `<g transform="translate(${X(i)},${Y(v)})" fill="${col}"><title>${sets[j][0]} · ${ys[i]} · ${fmt(v)}</title>${vals[i - 1] != null ? `<path d="M0 0L${X(i - 1) - X(i)} ${Y(vals[i - 1]) - Y(v)}" stroke="${col}" stroke-width="2.6"/>` : ""}${j === 0 ? '<circle r="4"/>' : `<rect x="-3.5" y="-3.5" width="7" height="7" transform="rotate(${j === 1 ? 45 : 0})"/>`}</g>`;
       })
       .join(""),
   )
   .join("")}</svg>
 <small>En verdi på 110 betyr en økning på 10 % siden ${baseYear}. Brudd i datagrunnlaget kan påvirke utviklingen.</small>`;
  }
  function splitView() {
    const pol = org === police;
    if (!pol && !span.some((y) => fixed(org, y)))
      return `<aside class="wfcall"><b>Hvor mange var fast ansatt?</b> Vi har bare utgifter fordelt på ansettelsesform her. Avtalte årsverk omfatter også midlertidige. Bruk årsrapport eller personalstatistikk for å fastslå grunnbemanningen.</aside>`;
    const get = (y) => fixed(org, y, unit, job);
    const x = get(a),
      y = get(b),
      valid = span.filter((t) => get(t));
    const rows = valid.map((t) => [t, ...get(t)]);
    const max = Math.max(...rows.map((r) => r[1] + r[2]), 1);
    return `<section class="box wfperm"><div class="line"><h2>Ble det flere faste årsverk?</h2>
 ${
   pol
     ? `<div class="line"><select id="wfarea" aria-label="Politienhet">${Object.keys(
         data.police,
       )
         .map((k) => opt(k, k, unit === k))
         .join("")}</select>
 <select id="wfjob" aria-label="Stillingskategori">${["Alle stillinger", "Politistillinger", "Påtalestillinger", "Sivile stillinger"].map((v, i) => opt(i - 1, v, job === i - 1)).join("")}</select></div>`
     : ""
 }</div>
 <p class="hint">${pol ? "Politidirektoratet · gjennomsnitt av 12 månedstall, uten PST. Filtrene gjelder bare denne boksen." : "HK-dir · DBH · registrerte årsverk 1. oktober, alle finansieringskilder."}</p>
 ${
   x && y
     ? `<div class="wfcards">${[
         "Faste årsverk",
         "Midlertidige og vikarer",
         "Samlet endring",
       ]
         .map((l, i) => {
           const start = i === 2 ? x[0] + x[1] : x[i],
             end = i === 2 ? y[0] + y[1] : y[i];
           return card(
             l,
             sign(end - start, 1),
             `${a} · ${fmt(start)} → ${b} · ${fmt(end)}`,
           );
         })
         .join(
           "",
         )}${card("Andel faste", y[0] + y[1] ? fmt((100 * y[0]) / (y[0] + y[1])) + " %" : "–", x[0] + x[1] ? `${fmt((100 * x[0]) / (x[0] + x[1]))} % i ${a}` : "–")}</div>`
     : "<p>Velg to år med dekning i oversikten under.</p>"
 }
 <div class="wfsplit"><strong>År</strong><small>Faste / midlertidige</small><strong>Faste</strong><strong>Midl.</strong></div>
 ${rows.map(([t, f, m]) => `<div class="wfsplit ${[a, b].includes(t) ? "wfsel" : ""}"><span>${t}</span><div><i style="width:${(f / max) * 100}%"></i><i style="width:${(m / max) * 100}%"></i></div><span>${fmt(f)}</span><span>${fmt(m)}</span></div>`).join("")}
 <p class="hint">${pol ? `Lønnede årsverk inkluderer betalt foreldrepermisjon${y ? " (" + fmt(y[2]) + " årsverk i " + b + ")" : ""} og sykefravær. Ulønnet permisjon er trukket fra.${unit.includes("distrikt") || unit.endsWith(" pd") ? " Distriktet dekker ikke særorganene." : ""}` : "Midlertidige inkluderer åremål som er rapportert som midlertidige. Faste stillinger kan være eksternt finansiert."} En overgang fra vikariat til fast stilling kan øke antall faste årsverk uten å øke samlet kapasitet. Tallene har en annen avgrensning enn SSBs årsgjennomsnitt.</p></section>`;
  }

  function policeResults() {
    const report =
      pod + "dokumenter-strategier-og-horinger/pod/arsrapport-2025/";
    const rows = [
      ["Politioperativt", 2022, [4898, 4753, 4826, 4760]],
      ["Straffesaksbehandling", 2022, [5710, 5585, 5674, 5987]],
      ["Forebygging", 2022, [821, 767, 796, 837]],
      ["Etterretning", 2022, [635, 660, 697, 775]],
      ["Administrativ støtte¹", 2022, [1755, 1786, 1783, 1820]],
      ["Overtidstimer per årsverk", 2021, [52, 61, 49, 50, 55]],
      [
        "Sykefravær uten feriefradrag (%)",
        2020,
        [4.9, 5.1, 5.9, 5.9, 6.1, 5.6],
        1,
      ],
      [
        "Påtaleavgjorte saker",
        2019,
        [316377, 315471, 286751, 304717, 334787, 340242, 349450],
      ],
      ["Oppklaring (%)", 2019, [50.9, 49.4, 48.8, 44.3, 42.3, 39.9, 39.4], 1],
      ["Responstid over 20 000 innb. (min)", 2023, [11, 11, 11]],
      ["Responstid 2 000–19 999 (min)", 2023, [18, 19, 19]],
      ["Responstid under 2 000 (min)", 2023, [30, 30, 30]],
    ];
    const yr = span.filter((y) => y >= 2019);
    return `<section class="box"><p class="eye">Hele politiet uten PST · nasjonale rapporter</p>
 <h2>Hvilke oppgaver fikk flere årsverk?</h2>
 <p>I 2025 økte antall årsverk i straffesaksbehandling med <b>313</b>, mens politioperativt arbeid gikk ned med <b>66</b>. Politidirektoratet knytter veksten i straffesaksbehandling og etterretning siden 2022 blant annet til innsatsen mot kriminelle nettverk og sikkerhetssituasjonen.</p>
 ${table(
   ["Tjeneste / resultat", ...yr],
   rows.map(([t, start, v, d]) => [t, ...yr.map((y) => num(v[y - start], d))]),
   "Politiets nasjonale nøkkeltall",
 )}
 <p class="hint">De fem første radene er utvalgte funksjoner ved årsslutt. Kategoriseringen er under utvikling. ¹ Sum av administrativ IKT, eiendom, sikkerhet, økonomi, HR, anskaffelser, kommunikasjon og sentralbord mv. Responstid er 80-prosentilen ved ekstraordinære hendelser. Oppklaringsprosenten har et eget beregningsgrunnlag.</p>
 <p><b>Hva kostet en oppklart sak?</b> Omtrent 125 400 saker ble regnet som oppklart i 2025. Rapportene fordeler ikke alle kostnader på oppklarte saker. En divisjon av hele politiets lønn på antallet ville også belastet sakene med beredskap, grensekontroll og andre oppgaver.</p>
 <p class="hint">${link(pod + "tall-og-fakta/bemanning-ressurser-og-dekningsgrad/ressursanalyser/politiets-ressursanalyse-2025.pdf", "Ressursanalyse 2025, tabell 3.1, 3.2 og 3.6")} · ${link(report + "politiets-arsrapport-2025.pdf", "Årsrapport, tabell 4 og 21")} · ${link(report + "vedlegg-1-politiets-straffesaksbehandling.-politiet-og-riksadvokaten.pdf", "Straffesaksbehandling, kap. 3.4 og vedlegg")}</p>
 </section>`;
  }
  const measures = [
    ["Lønn inkludert overtid", payroll, "kr"],
    ["Lønn til fast ansatte", (r) => r.f, "kr"],
    ["Lønn til midlertidige", (r) => r.m, "kr"],
    ["Overtid", (r) => r.o, "kr"],
    ["Lønn per årsverk uten overtid", wage, "unit"],
    ["Konsulenter", (r) => r.c, "kr"],
    ["Innleie av vikarer", (r) => r.v, "kr"],
    ["Avtalte årsverk", (r) => r.n],
    ["Årsverk i deltidsstillinger", (r) => r.part],
    ["Ansatte", (r) => r.people],
    ["Ledere", (r) => r.leaders],
    ["Andel ledere", (r) => r.share, "%"],
    [
      "Årsverk per 1 000 innb. i Norge",
      (r, y) => (r.n ? (r.n * 1000) / data.pop[y] : null),
      "rate",
    ],
  ];
  function splitSummary() {
    const x = fixed(org, a),
      y = fixed(org, b);
    if (!x || !y) return "";
    const changes = [y[0] - x[0], y[1] - x[1]];
    return `<button id="wfsplitjump">${org === police ? "Politiet uten PST" : "DBH · 1. oktober"} · Faste årsverk <b>${sign(changes[0], 1)}</b> · Midlertidige <b>${sign(changes[1], 1)}</b> · Samlet <b>${sign(changes[0] + changes[1], 1)}</b> ↓</button>`;
  }
  function overviewTop(series) {
    const x = series[a],
      y = series[b],
      f = cpi(b) / cpi(a);
    if (!x || !y)
      return `<p class="wfcall">Det mangler lønnsregnskap i ${!x ? a : b}. Velg år med dekning. Tilgjengelige år er ${Object.keys(series).join(", ")}.</p>`;
    const n = delta(x.n, y.n),
      z = delta(payroll(x) * f, payroll(y));
    const comparable = x.net === y.net;
    const warnings = [];
    if (!comparable)
      warnings.push(
        "Regnskapsprinsippet er endret. Tallene er ikke direkte sammenlignbare.",
      );
    if ((x.name || data.org[org].name) !== (y.name || data.org[org].name))
      warnings.push(
        "Navnet var " +
          esc(x.name || data.org[org].name) +
          " i " +
          a +
          ". Sjekk om oppgaver er flyttet.",
      );
    if (Math.abs(change(x.n, y.n)) > 25)
      warnings.push(
        "Stor endring i årsverk. Undersøk omorganisering eller flytting av oppgaver før du tolker lønnsveksten.",
      );
    if (org === police)
      warnings.push(
        "DFØ summerer flere kapitler, inkludert kap. 444 (PST) i 2025. Politidirektoratets egne tall nedenfor utelater PST. DFØ og SSB kan ha ulik avgrensning.",
      );
    return `<div class="wfcards box">${card("Reell endring i lønnssum", kr(z, true), pct(change(payroll(x) * f, payroll(y))) + " inkl. overtid")}
 ${card("Avtalte årsverk", sign(n), num(x.n) + " → " + num(y.n))}
 ${card("Reell lønnsutgift per årsverk", pct(change(wage(x) * f, wage(y))), wage(y) ? num(wage(y)) + " kr uten overtid" : "Mangler årsverk")}
 ${card("Reell endring i overtid", kr(y.o - x.o * f, true), kr(y.o) + " kr i " + b)}</div>
 ${splitSummary()}
 ${warnings.length ? `<p class="hint">${warnings.join(" ")}</p>` : ""}
 ${org === police && b === 2025 ? '<p class="wfcall"><b>Hvorfor steg utbetalingene så mye i 2025?</b> Politidirektoratet oppgir 10,4 % høyere lønnsutbetalinger enn i 2024. Lønnsoppgjøret fra mai 2024 ble etterbetalt i 2025. Justert for oppgjøret økte grunnlønn med faste tillegg med rundt 5,0 % fra desember til desember. Begge tall er nominelle.</p>' : ""}
 <div class="wfgrid"><section class="box">${bridge(x, y)}</section><section class="box">${trend(series)}</section></div>
 `;
  }
  function overviewRest(series) {
    const x = series[a],
      y = series[b],
      f = cpi(b) / cpi(a);
    const period = periodView.columns("wfYears", a, b);
    if ((!x || !y) && !periodView.isOpen("wfYears")) return "";
    return `<section class="box"><h2>Regnskap og bemanning</h2><p class="hint">Kronebeløp i ${b}-kroner. Endring i lederandel oppgis i prosentpoeng.</p>
 ${table(
   ["Nøkkeltall", ...period, "Endring", "Vekst"],
   measures.map(([title, get, kind]) => {
     const convert = (v, m) =>
       v == null ? null : v * (kind === "kr" || kind === "unit" ? m : 1);
     const u = x ? convert(get(x, a), f) : null,
       v = y ? convert(get(y, b), 1) : null,
       diff = delta(u, v);
     const format = (t, show = false) =>
       t == null
         ? "–"
         : kind === "kr"
           ? kr(t, show)
           : (show ? plus(t) : "") +
             fmt(t, kind === "rate" ? 4 : kind === "%" ? 1 : 0) +
             (kind === "%"
               ? show
                 ? " pp"
                 : " %"
               : kind === "unit"
                 ? " kr"
                 : "");
     return [
       title,
       ...period.map((t) =>
         series[t] ? format(convert(get(series[t], t), cpi(b) / cpi(t))) : "–",
       ),
       color(diff, format(diff, true)),
       kind === "%" ? "–" : pct(change(u, v)),
     ];
   }),
 )}
 <p class="hint">Lønn til faste og midlertidige er ført uten overtid. Konsulenter og innleie ligger utenfor lønnssummen. «–» betyr at tall eller sammenligningsgrunnlag mangler.</p></section>`;
  }
  function annualData(series) {
    return `<section class="box"><div class="line"><h2>År for år</h2><button id="wfcsv">Last ned CSV</button></div><p class="hint">Nominelle beløp i millioner kroner. Per årsverk vises i kroner uten overtid.</p>
 ${table(
   [
     "År",
     "Lønn faste",
     "Lønn midl.",
     "Overtid",
     "Konsulenter",
     "Årsverk",
     "Kr per årsverk",
     "SSB-enhet",
     "Regnskap",
   ],
   Object.entries(series).map(([y, r]) => [
     y,
     ...[r.f, r.m, r.o, r.c].map((v) => (v == null ? "–" : fmt(v / 1e6, 2))),
     num(r.n),
     num(wage(r)),
     r.id || "–",
     r.net ? "SRS" : "Kontant",
   ]),
 )}
 </section>`;
  }
  function posts(r) {
    if (!r) return "";
    if (r.net)
      return `<p class="hint">Nettobudsjettert virksomhet. Lønn fra virksomhetsregnskapet kan ikke fordeles direkte på statens tilskuddsposter.</p>`;
    const items = Object.entries(r.posts).sort((a, b) => b[1] - a[1]);
    return `<details class="box"><summary>Se lønn på ${items.length} regnskapsposter i ${b}</summary>
 <p class="hint">Lønn med overtid, i løpende kroner. Hver rad viser bare denne virksomhetens beløp.</p>
 ${table(
   ["Kapittel og post", "Lønn inkl. overtid"],
   items.map(([k, v]) => [
     rec(k, b).r != null
       ? `<button data-wfpost="${k}">${code(k)} · ${esc(rec(k, b).c)} · ${esc(rec(k, b).n)}</button>`
       : +k
         ? code(k)
         : "Uten postkode",
     kr(v),
   ]),
 )}</details>`;
  }
  function methods() {
    return `<details class="box" id="wfmethod"><summary>Metode, avgrensninger og kilder</summary>
 <h3>Hva er registrert?</h3>
 <p>${link("https://statsregnskapet.dfo.no/", "DFØ")} · Lønn til fast ansatte (500–503), midlertidige (510–513) og overtid (505–506 og 515–516). Andre kontoer, som egne feriepenger, pensjon, refusjoner og arbeidsgiveravgift, inngår ikke. Kontoer uten føring regnes som null ved tilgjengelig regnskap. Konsulentkjøp (670–673) og vikarinnleie (674) vises fra 2019. Balanseførte kjøp på andre kontoer er utelatt.</p>
 <p>Kontantregnskapet omfatter alle poster ført på organisasjonsnummeret. For nettobudsjetterte virksomheter bruker vi periodisert SRS-regnskap. Tidspunktet for utgiftsføring kan avvike. Utgifter fordeles ikke på ansatte eller resultater uten dokumentasjon.</p>
 <p>SSB · ${[
   ["12623", "Avtalte årsverk"],
   ["12624", "Deltid"],
   ["12827", "Ledere"],
   ["07459", "Folketall"],
 ]
   .map(([n, l]) => link(stats + n + "/", n + " " + l))
   .join(
     " · ",
   )}. Årsgjennomsnitt kobles via virksomhetsnavn og eksplisitte kodevalg per organisasjonsnummer. Ulik dekning, fusjoner og brudd kan gi utslag. Befolkning er snittet ved årets start og slutt i hele Norge.</p>
 <p>${link("https://www.politiet.no/om-politiet/tall-og-fakta/bemanning/", "Politiets bemanningsstatistikk")} · 12 måneder fra grunnlagsarket i august 2026-utgaven per hele år fra 2018. ${link("https://dbh-data.dataporten-api.no/Tabeller/bulk-csv?rptNr=225", "HK-dir, DBH tabell 225 (CSV)")} · ansettelsesform F/M, alle stillingstyper. Ansatte i en fast stilling er et mål på grunnbemanning. Det sier ikke hvor mange som er på vakt.</p>
 <h3>Hvordan fordeles veksten?</h3>
 <p>Vi justerer hele startårets lønn med ${link("https://www.ssb.no/priser-og-prisindekser/konsumpriser/statistikk/konsumprisindeksen", "KPI")}. Endringen i avtalte årsverk ganges med prisjustert startlønn per årsverk uten overtid. Deretter ganges endringen i reell lønn per årsverk med sluttårets årsverk. Reell endring i overtid kommer i tillegg. Samspillet mellom vekst i årsverk og lønn ligger dermed i lønnsleddet. Summen av de fire beløpene er nominell endring før avrunding.</p>
 <p>Dette er en regnskapsmessig oppdeling. Den kan ikke avgjøre hvilke midler som finansierte en bestemt stilling. Siste hele regnskapsår er 2025. Budsjett og delårsdata er utelatt.</p></details>`;
  }

  function rank() {
    const f = cpi(b) / cpi(a);
    const rows = list
      .filter(
        (k) =>
          data.org[k].name.toLowerCase().includes(filter.toLowerCase()) ||
          (k.includes(filter) && filter),
      )
      .map((k) => {
        const r = data.org[k].series,
          x = r[a],
          y = r[b];
        if (!x || !y || x.net !== y.net) return null;
        const u = fixed(k, a),
          v = fixed(k, b);
        if (onlySplit && (!u || !v)) return null;
        return {
          k,
          n: delta(x.n, y.n),
          fixed: delta(u?.[0], v?.[0]),
          pay: change(payroll(x) * f, payroll(y)),
          unit: change(wage(x) * f, wage(y)),
          ot: y.o - x.o * f,
        };
      })
      .filter(Boolean)
      .sort((x, y) => (y[sort] ?? -Infinity) - (x[sort] ?? -Infinity));
    $("wfranking").innerHTML =
      `<p class="hint">${rows.length} med regnskap begge år · ${a}–${b} · kronebeløp justert til ${b}-kroner</p>` +
      table(
        [
          "Velg virksomhet",
          "Δ årsverk",
          "Δ faste",
          "Lønnsvekst inkl. overtid",
          "Per årsverk",
          "Δ overtid",
        ],
        rows.map((r) => [
          `<button data-wforg="${r.k}">${esc(data.org[r.k].name)}</button>`,
          sign(r.n),
          sign(r.fixed, 1),
          pct(r.pay),
          pct(r.unit),
          kr(r.ot, true),
        ]),
        "Endringer på tvers av virksomheter",
      );
  }
  function staffYears(series) {
    periodView.mount(
      "wfYears",
      a,
      b,
      esc(data.org[org].name) + " år for år",
      `${b}-kroner · Hele virksomheten. Lønnsutgifter til faste og midlertidige er uten overtid. «–» betyr at tall mangler.${org === police ? " Faste og midlertidige årsverk er politiets egne tall uten PST." : ""}`,
      [
        "Avtalte årsverk",
        "Faste årsverk",
        "Midlertidige årsverk",
        "Lønn faste",
        "Lønn midlertidige",
        "Overtid",
        "Lønn per årsverk",
        "Innleie av vikarer",
      ],
      (y) => {
        const r = series[y],
          split = fixed(org, y);
        const real = (v) => (v == null ? null : (v * cpi(b)) / cpi(y));
        return [
          num(r?.n),
          num(split?.[0], 1),
          num(split?.[1], 1),
          ...["f", "m", "o"].map((k) => kr(real(r?.[k]))),
          r?.n ? num(real(wage(r))) + " kr" : "–",
          kr(real(r?.v)),
        ];
      },
      () => {
        $("wfMetrics").innerHTML = overviewRest(series);
      },
    );
  }

  function renderStaff() {
    const item = data.org[org],
      series = item.series;
    $("staff").innerHTML =
      `<div class="line intro"><h1>Lønn eller flere årsverk?</h1><button id="wfsource">Slik er det beregnet ↓</button></div>
 <div class="wfcontrols"><label>Virksomhet<select id="wforg">${list.map((k) => opt(k, data.org[k].name, k === org)).join("")}</select></label>
 <label>Fra<select id="wfa">${yrs(2016, b - 1, a)}</select></label>
 <label>Til<select id="wfb">${yrs(a + 1, 2025, b)}</select></label>
 <button id="wfjump">Sammenlign virksomheter ↓</button></div>
 <div id="wfYears"></div>
 <p class="hint">${esc(item.name)} · org.nr. ${org} · hele virksomheten · ${a}–${b} · regnskap i ${b}-kroner</p>
 ${agencyResults.preview(org, a, b)}
 ${overviewTop(series)}
 <div id="wfbreakdown">${splitView()}</div>
 <div id="wfMetrics">${overviewRest(series)}</div>
 ${org === police ? policeResults() : ""}
 ${annualData(series)}
 ${posts(series[b])}
 <section class="box" id="wfcompare"><h2>Sammenlign virksomheter</h2>
 <p>Hvilke virksomheter fikk flere årsverk, og hvor økte lønnsutgiftene per årsverk? Velg en rad for å se detaljene.</p>
 <div class="line"><input type="search" id="wffilter" placeholder="Søk på navn eller org.nr." aria-label="Søk i virksomheter" value="${esc(filter)}"><label>Sorter etter <select id="wfsort">${Object.entries(
   {
     n: "Flest nye årsverk",
     fixed: "Flest nye faste årsverk",
     pay: "Størst realvekst i lønnssum",
     unit: "Størst realvekst per årsverk",
     ot: "Størst økning i overtid",
   },
 )
   .map(([v, t]) => opt(v, t, v === sort))
   .join("")}</select></label>
 <label><input id="wfonly" type="checkbox" ${onlySplit ? "checked" : ""}> Har tall for faste årsverk</label></div>
 <div id="wfranking"></div><small>Δ betyr endring. «–» er ukjent. Årsverk i første kolonne er avtalte årsverk fra SSB. Faste årsverk følger politiets og HK-dirs egne definisjoner. Omorganiseringer kan gi store utslag.</small></section>
 ${methods()}`;
    staffYears(series);
    rank();
  }
  function csv() {
    const series = data.org[org].series;
    download(`bemanning-${org}-${a}-${b}`, [
      [
        "År",
        "Organisasjonsnr",
        "Navn",
        "Regnskap",
        "SSB-enhet",
        "KPI",
        ...measures.map((x) => x[0]),
        "Enhet for ansettelsesform",
        "Stillingskategori",
        "Faste årsverk",
        "Midlertidige årsverk",
        "Herav foreldrepermisjon i alt",
        "Kronebeløp",
      ],
      ...span
        .filter((y) => series[y] && y >= a && y <= b)
        .map((y) => {
          const r = series[y],
            split = fixed(org, y, unit, job);
          return [
            y,
            org,
            r.name || data.org[org].name,
            r.net ? "SRS" : "Kontant",
            r.id,
            cpi(y),
            ...measures.map(([, get]) => get(r, y)),
            split ? (org === police ? unit : data.org[org].name) : null,
            split ? ["Alle", "Politi", "Påtale", "Sivile"][job + 1] : null,
            split?.[0],
            split?.[1],
            split?.[2],
            "Nominelle kroner",
          ];
        }),
    ]);
  }
  function postPay(k, y) {
    const values = [0, 0, 0];
    for (const [key, v] of Object.entries(db.arts[y]?.[k]?.[1] || {})) {
      const c = parseInt(key, 10);
      if (c >= 500 && c <= 503) values[0] += v;
      else if (c >= 510 && c <= 513) values[1] += v;
      else if ([505, 506, 515, 516].includes(c)) values[2] += v;
    }
    return values;
  }
  function links(k, y) {
    if (!data || k >= 300000) return "";
    const yr = Math.min(y, 2025);
    const items = list
      .filter((id) => data.org[id].series[yr]?.posts[k] > 0)
      .sort(
        (i, j) =>
          data.org[j].series[yr].posts[k] - data.org[i].series[yr].posts[k],
      );
    const values = postPay(k, yr);
    if (!values.some(Boolean) && !items.length) return "";
    const history = years
      .filter((t) => t >= 2014 && t <= yr)
      .map((t) => [t, ...postPay(k, t)])
      .filter((row) => row.slice(1).some(Boolean));
    const lines = history.map(([t, ...pay]) => [
      t,
      ...pay.map((v) => kr((v * cpi(yr)) / cpi(t))),
      kr((pay.reduce((a, b) => a + b, 0) * cpi(yr)) / cpi(t)),
    ]);
    const report = lines.length
      ? `<details><summary>Lønn på ${code(k)} år for år · ${yr}-kroner</summary><p class="hint">År med lønnsføringer. Endret postinnhold eller kontering kan gi brudd. Lønn til faste og midlertidige vises uten overtid.</p>${table(["År", "Faste", "Midlertidige", "Overtid", "Totalt"], lines, "Lønn på budsjettposten")}</details>`
      : "";

    return `<aside class="wfcall"><b>Lønn og bemanning · ${yr}</b><p class="hint">Lønn og overtid på denne posten. Årsverk gjelder hele virksomheten.</p>${report}<div class="links">${items.map((i) => `<button data-wforg="${i}" data-wfyear="${yr}">${esc(data.org[i].name)} · ${kr(data.org[i].series[yr].posts[k])} →</button>`).join("")}</div></aside>`;
  }
  const hash = () => `#bemanning/${org}/${a}/${b}`;
  function navigate() {
    const [tab, id, start, end] = location.hash.split("/");
    const on = tab === "#bemanning";
    const municipal = tab === "#kommuner";
    const audit = tab === "#revisjon";
    $("audit").hidden = !audit;
    $("auditTab").setAttribute("aria-pressed", String(audit));
    if (audit) auditView.go();
    const results = tab === "#resultater";
    $("agency").hidden = !results;
    $("agencyTab").setAttribute("aria-pressed", String(results));
    if (results) agencyResults.route(location.hash);
    $("page").hidden = on || municipal || results || audit;
    $("komm").hidden = !municipal;
    $("kommTab").setAttribute("aria-pressed", String(municipal));
    if (municipal) municipalities.route(location.hash);
    $("staff").hidden = !on;
    $("budgetTab").setAttribute(
      "aria-pressed",
      String(!on && !municipal && !results && !audit),
    );
    $("staffTab").setAttribute("aria-pressed", String(on));
    if (on) {
      if (
        list.includes(id) &&
        span.includes(+start) &&
        span.includes(+end) &&
        +start < +end
      ) {
        if (id !== org) {
          unit = all;
          job = -1;
        }
        org = id;
        a = +start;
        b = +end;
      }
      renderStaff();
    }
    if (municipal && location.hash.split("/")[5])
      $("kmServices").scrollIntoView();
    else window.scrollTo(0, 0);
  }
  function openOrg(id, end) {
    const available = Object.keys(data.org[id].series).map(Number);
    let first = a,
      last = end || b;
    if (!available.includes(last)) last = available.at(-1);
    if (first >= last || !available.includes(first))
      first = available.filter((y) => y < last).at(-1) ?? last - 1;
    if (last === 2016) {
      first = 2016;
      last = 2017;
    }
    const h = `#bemanning/${id}/${first}/${last}`;
    if (location.hash === h) navigate();
    else location.hash = h;
  }
  async function init() {
    const [staffData, records] = await Promise.all([
      decode("staffData"),
      decode("resultData"),
      municipalities.init(),
    ]);
    data = staffData;
    auditView.init(table, records);
    agencyResults.init(data.org, table, records);
    list = Object.keys(data.org).sort((i, j) =>
      data.org[i].name.localeCompare(data.org[j].name, "nb"),
    );
    $("sections").hidden = false;
    $("staffTab").onclick = () => (location.hash = hash());
    $("budgetTab").onclick = () => (location.hash = "budsjett");
    window.addEventListener("hashchange", navigate);
    document.addEventListener("click", (e) => {
      const t = e.target.closest("button");
      if (!t) return;
      const d = t.dataset;
      if (d.wforg) {
        if ($("dialog").open) $("dialog").close();
        openOrg(d.wforg, +d.wfyear);
      }
      if (d.wfpost) detail(+d.wfpost, true, b);
      if (t.id === "wfcsv") csv();
      if (t.id === "wfsplitjump") {
        $("wfbreakdown").scrollIntoView();
      }
      if (t.id === "wfjump") $("wfcompare").scrollIntoView();
      if (t.id === "wfsource") {
        $("wfmethod").open = true;
        $("wfmethod").scrollIntoView();
      }
    });
    $("staff").addEventListener("change", (e) => {
      const { id, value, checked } = e.target;
      switch (id) {
        case "wforg":
          openOrg(value);
          break;
        case "wfa":
          a = +value;
          location.hash = hash();
          break;
        case "wfb":
          b = +value;
          location.hash = hash();
          break;
        case "wfarea":
        case "wfjob":
          unit = $("wfarea").value;
          job = +$("wfjob").value;
          $("wfbreakdown").innerHTML = splitView();
          $(id).focus({ preventScroll: true });
          break;
        case "wfonly":
          onlySplit = checked;
          rank();
          break;
        case "wfsort":
          sort = value;
          rank();
          break;
      }
    });
    $("staff").addEventListener("input", (e) => {
      if (e.target.id === "wffilter") {
        filter = e.target.value;
        rank();
      }
    });
    if (/^#(bemanning|kommuner|resultater|revisjon)/.test(location.hash))
      navigate();
    else $("budgetTab").setAttribute("aria-pressed", "true");
  }
  return { init, links, explain, postPay };
})();
