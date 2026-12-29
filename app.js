"use strict";
const $ = (id) => document.getElementById(id);
const esc = (t) =>
  String(t ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const fmt = (n, p = 1) =>
  n.toLocaleString("nb-NO", {
    minimumFractionDigits: p,
    maximumFractionDigits: p,
  });
const plus = (n) => (n > 0 ? "+" : "");
function kr(n, sign = false) {
  if (n == null) return "–";
  const a = Math.abs(n),
    [unit, u] =
      a >= 1e9
        ? [1e9, " mrd."]
        : a >= 1e6
          ? [1e6, " mill."]
          : a >= 1e3
            ? [1e3, " tusen"]
            : [1, ""];
  return (
    (sign ? plus(n) : "") +
    fmt(n / unit, unit === 1 ? 0 : a / unit >= 100 ? 1 : 2) +
    u
  );
}
const pct = (n) =>
  n == null ? "–" : plus(n) + fmt(n, Math.abs(n) < 0.1 ? 2 : 1) + " %";
const tag = (n, p = false) =>
  `<strong class="${n < 0 ? "minus" : n > 0 ? "plus" : ""}">${p ? pct(n) : kr(n, true)}</strong>`;
const link = (url, t) =>
  url
    ? `<a target="_blank" rel="noopener" href="${esc(url)}">${esc(t)} ↗</a>`
    : "";
const opt = (v, t, selected = false) =>
  `<option value="${v}" ${selected ? "selected" : ""}>${esc(t)}</option>`;
const yrs = (lo, hi, val) =>
  years
    .filter((y) => y >= lo && y <= hi)
    .map((y) => opt(y, y, y === val))
    .join("");
const basis = () => (s.key === "b" ? "Saldert budsjett" : "Årsregnskap");
const price = () => (s.real ? s.b + "-kroner" : "løpende kroner");
const latest = (k) => Object.values(db.posts[k]).at(-1);
const label = (k) => code(k) + " · " + latest(k).c + " · " + latest(k).n;
const pair = (t, v, cls = "") =>
  `<div class="pair ${cls}"><span>${t}</span><b>${v}</b></div>`;
const types = {
  up: "Økning",
  down: "Nedgang",
  equal: "Uendret",
  new: "Kun sluttår¹",
  gone: "Kun startår¹",
  mid: "Kun mellomår",
  warn: "Endret navn / brudd",
  none: "Utenfor utvalget",
};
let rows,
  visible,
  total,
  selected,
  year,
  other,
  charts = [],
  searchText = {},
  lastBudget = 2027;
function tabs(id, options, current) {
  $(id).innerHTML = options
    .map(
      ([v, t]) =>
        `<button data-${id}="${v}" aria-pressed="${v === current}">${t}</button>`,
    )
    .join("");
}
function chart(series, range, compare = null) {
  const n = charts.length;
  const lines = compare
    ? [
        [series, s.key, code(selected), "#006b69"],
        [compare, s.key, code(other), "#a54d13"],
      ]
    : [
        [series, "b", "Saldert budsjett", "#006b69"],
        [series, "r", "Regnskap", "#b15110"],
      ];
  const vals = lines.map(([o, key]) => range.map((y) => money(o[y]?.[key], y)));
  const all = vals.flat().filter((x) => x != null);
  if (!all.length) return "<p>Ingen helårstall å tegne.</p>";
  const small = window.innerWidth < 650,
    W = small ? 356 : 670,
    H = small ? 202 : 225,
    L = small ? 64 : 82,
    R = W - 20;
  const hi = Math.max(...all),
    lo = Math.min(...all),
    pad = (hi - lo || Math.abs(hi) || 1) * 0.12;
  const min = lo >= 0 ? Math.max(0, lo - pad) : lo - pad,
    max = hi + pad;
  const x = (i) => L + ((R - L) * i) / (range.length - 1),
    y = (v) => H - 30 - ((H - 50) * (v - min)) / (max - min);
  const peak = Math.max(Math.abs(min), Math.abs(max)),
    u = peak >= 1e9 ? 1e9 : peak >= 1e6 ? 1e6 : peak >= 1000 ? 1000 : 1;
  let svg = "";
  for (let i = 0; i < 5; i++) {
    const v = min + ((max - min) * i) / 4;
    svg += `<path d="M${L} ${y(v)}H${R}" stroke="#dbe4e4"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v / u, Math.min(5, Math.max(0, Math.ceil(-Math.log10((max - min) / u / 6)))))}</text>`;
  }
  if (min < 0 && max > 0)
    svg += `<path d="M${L} ${y(0)}H${R}" stroke="#7d9295"/>`;
  const tick = Math.ceil(range.length / (small ? 5 : 9));
  range.forEach((v, i) => {
    if (
      i === range.length - 1 ||
      (i % tick === 0 && i <= range.length - 1 - tick)
    )
      svg += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${v}</text>`;
  });
  function read(i) {
    return (
      "<b>" +
      range[i] +
      "</b>" +
      lines
        .map(
          (l, j) =>
            `<span style="color:${l[3]}">${l[2]} <b>${kr(vals[j][i])}</b></span>`,
        )
        .join("")
    );
  }
  charts.push({ read, range });
  lines.forEach((l, j) => {
    let path = "",
      dots = "";
    vals[j].forEach((v, i) => {
      if (v == null) return;
      path +=
        (!i || vals[j][i - 1] == null ? "M" : "L") + x(i) + " " + y(v) + " ";
      dots += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" stroke="white" fill="${l[3]}"/>`;
    });
    svg += `<path d="${path}" stroke="${l[3]}" stroke-width="2.8" fill="none" ${j ? 'stroke-dasharray="6 3"' : ""}/>${dots}`;
  });
  const point = selected ? range.indexOf(year) : -1;
  range.forEach((v, i) => {
    const step = x(1) - x(0),
      left = i ? x(i) - step / 2 : L - 10,
      right = i === range.length - 1 ? R + 10 : x(i) + step / 2;
    svg += `<rect tabindex="0" aria-label="${v}" data-chart="${n}" data-i="${i}" x="${left}" width="${right - left}" y="5" height="${H - 8}" fill="#006b69" opacity="${i === point ? 0.1 : 0}"/>`;
  });
  return `<div class="plot"><div class="legend">${lines.map((l, i) => `<span><i class="swatch ${i ? "dash" : ""}" style="border-color:${l[3]}"></i>${l[2]}</span>`).join("")}<small>${u === 1e9 ? "Mrd." : u === 1e6 ? "Mill." : u === 1000 ? "Tusen" : "Kr"} · ${price()}</small></div><svg viewBox="0 0 ${W} ${H}" aria-label="Utvikling over tid">${svg}</svg><div class="read" id="read${n}">${read(point < 0 ? range.length - 1 : point)}</div></div>`;
}
// Each tab keeps its own disclosure state across period and filter changes.
const periodView = (() => {
  const expanded = new Set();
  const range = (start, end) => years.filter((y) => y >= start && y <= end);
  const columns = (id, start, end) =>
    expanded.has(id) ? range(start, end) : [start, end];
  function mount(id, start, end, title, note, headers, row, refresh) {
    const wrapper = $(id);
    const ys = range(start, end);
    wrapper.className = "period-view";
    wrapper.innerHTML = `<button type="button" aria-controls="${id}Table"></button><section class="box" id="${id}Table" hidden></section>`;
    const button = wrapper.firstElementChild,
      panel = wrapper.lastElementChild;
    const update = () => {
      const open = expanded.has(id);
      button.setAttribute("aria-expanded", String(open));
      button.innerHTML = `<span aria-hidden="true">${open ? "−" : "+"}</span> ${open ? "Skjul årsoversikt" : "Vis alle år"} <small>${start}–${end}</small>`;
      panel.hidden = !open;
      if (open)
        panel.innerHTML = `<h2>${title}</h2><p class="hint">${note}</p>
      <div class="scroll" tabindex="0"><table aria-label="${title} ${start}–${end}">
        <thead><tr><th scope="col">År</th>${headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
        <tbody>${ys
          .map(
            (y) =>
              `<tr><th scope="row">${y}</th>${row(y)
                .map((v) => `<td>${v ?? "–"}</td>`)
                .join("")}</tr>`,
          )
          .join("")}</tbody>
      </table></div>`;
    };
    button.onclick = () => {
      if (expanded.has(id)) expanded.delete(id);
      else expanded.add(id);
      update();
      refresh();
    };
    update();
  }
  return { mount, columns, range, isOpen: (id) => expanded.has(id) };
})();

function budgetYears() {
  periodView.mount(
    "budgetYears",
    s.a,
    s.b,
    s.income ? "Inntekter år for år" : "Utgifter år for år",
    `${price()} · ${s.core ? "Uten olje, fond og lån" : "Alle poster"}. Veksten gjelder ${s.key === "r" ? "regnskapet" : "saldert budsjett"} fra året før i perioden. «–» betyr at tall mangler. Tabellen over kapitler og poster viser også alle valgte år.`,
    ["Saldert budsjett", "Endelig budsjett", "Årsregnskap", "Årsvekst"],
    (y) => [
      ...["b", "f", "r"].map((key) => kr(money(total[y]?.[key], y))),
      y === s.a
        ? "–"
        : pct(
            change(
              money(total[y - 1]?.[s.key], y - 1),
              money(total[y]?.[s.key], y),
            ),
          ),
    ],
    filter,
  );
}
function budgetRows(list, limit) {
  const ys = periodView.columns("budgetYears", s.a, s.b);
  return `<div class="scroll year-matrix" tabindex="0"><table aria-label="Kapitler og poster år for år"><thead><tr><th>Kapittel / post</th>${ys.map((y) => `<th scope="col">${y}</th>`).join("")}<th>Endring</th></tr></thead><tbody>${list
    .slice(0, limit)
    .map(
      (o) =>
        `<tr><th scope="row"><button data-${o.c ? "chapter" : "post"}="${o.id}"><small>${o.c ? "Kap. " + o.id : code(o.id)}${o.warn ? " · Sjekk brudd" : ""}</small> ${esc(o.name)}</button></th>${ys.map((y) => `<td>${kr(money(o.series[y]?.[s.key], y))}</td>`).join("")}<td>${o.delta == null ? "–" : tag(o.delta)}</td></tr>`,
    )
    .join("")}</tbody></table></div>`;
}

function overview() {
  const m = metrics(total),
    infl = cpi(s.b) / cpi(s.a),
    adjust = m.from * infl,
    real = m.to - adjust;
  const parts = [
    ["Utgangspunkt i " + s.a, m.from],
    ["Prisvekst · " + pct((infl - 1) * 100), adjust - m.from],
    ["Endring utover KPI", real],
  ];
  const denom = parts.reduce((a, t) => a + Math.abs(t[1]), 0) || 1;
  $("overview").innerHTML =
    `<div class="grid"><article class="box"><div class="eye">${basis()} · ${s.income ? "Inntekter" : "Utgifter"} ${s.b}</div>
 <div class="headline"><b>${kr(m.to)} kr</b><span>${tag(m.pct, true)} ${s.real ? "utover KPI" : "nominelt"} siden ${s.a}</span></div>
 ${chart(
   total,
   years.filter((y) => y >= s.a && y <= s.b),
 )}</article>
 <article class="box story"><div class="eye">Fra ${s.a} til ${s.b}</div><h2>Hvor mye skyldes prisvekst?</h2>
 <div class="stack">${parts.map((p, i) => `<i class="seg${i}" style="width:${(Math.abs(p[1]) / denom) * 100}%"></i>`).join("")}</div>
 ${parts.map(([t, v], i) => pair(`<i class="dot seg${i}"></i>${t}`, kr(v, i > 0))).join("")}
 ${pair("Totalt i " + s.b, kr(m.to), "sum")}
 <p>Med samme kjøpekraft som i ${s.a} ville beløpet vært <b>${kr(adjust)}</b> kr i ${s.b}. ${s.key === "b" ? "Budsjettet" : "Regnskapet"} ligger <b>${fmt(Math.abs(change(adjust, m.to)))} % ${real >= 0 ? "over" : "under"}</b> det nivået.</p>${real < 0 ? "<small>Stolpen viser størrelsen på hvert ledd uten fortegn.</small>" : ""}</article></div>
 <p class="hint">${s.core ? "Uten petroleum, overføringer til og fra oljefondet og post 90–99." : "Alle poster inkludert. Fondsoverføringer og finansiering gjør at samlede budsjetterte inntekter og utgifter balanserer."} KPI for 2026–2027 er anslag. Siste årsregnskap er 2025. Januar–oktober 2026 finnes på hver post med rapporterte tall.</p>`;
}
function table(list, limit) {
  const max = Math.max(1, ...list.map((t) => Math.abs(t.weight)));
  return (
    `<div class="row labels"><span>Kapittel / post</span><span>${s.a}</span><span>${s.b}</span><span>Utslag i kr</span><span>${s.real ? "Utover KPI" : "Nominelt"}</span><span></span></div>` +
    list
      .slice(0, limit)
      .map((o) => {
        const {
            id,
            c,
            title,
            name,
            weight,
            delta,
            pct: p,
            start,
            to,
            kind,
          } = o,
          missing = delta == null;
        return `<button class="row" data-${c ? "chapter" : "post"}="${id}">
  <span class="desc"><small>${c ? "Kap. " + id : code(id) + " · " + esc(title)}</small><b>${esc(name)}</b>${missing || o.warn ? "<em>" + types[kind] + "</em>" : ""}</span>
  <span>${kr(start)}</span><span>${kr(to)}</span>
  <span class="bar"><i class="${weight < 0 ? "neg" : ""} ${missing || o.warn ? "ghost" : ""}" style="width:${(Math.abs(weight) / max) * 49}%"></i></span>
  <span>${missing ? "–" : tag(delta)}<small>${missing ? "" : o.warn ? "Sjekk brudd" : pct(p)}</small></span><span class="arrow">›</span></button>`;
      })
      .join("")
  );
}
function filter() {
  const q = $("search").value.toLowerCase().trim().split(/\s+/),
    f = $("filter").value,
    sort = $("sort").value;
  visible = rows.filter(
    (o) =>
      q.every((t) => o.keys.some((k) => searchText[k].includes(t))) &&
      (!f || o.kind === f),
  );
  const score = (o) =>
    sort === "end"
      ? (o.to ?? -Infinity)
      : sort === "pct"
        ? o.warn || o.pct == null
          ? -Infinity
          : Math.abs(o.pct)
        : sort === "code"
          ? -o.id
          : Math.abs(o.weight);
  visible.sort((a, b) => score(b) - score(a) || a.id - b.id);
  $("result").innerHTML =
    `<p class="hint">${visible.length} treff · ${basis()} · ${price()}. Velg en rad for detaljer. Lys stolpe markerer brudd eller manglende endepunkt. ¹ Gjelder de to valgte endepunktene.</p>` +
    (periodView.isOpen("budgetYears")
      ? budgetRows(visible, s.limit)
      : table(visible, s.limit)) +
    (visible.length > s.limit
      ? '<button class="more" id="more">Vis flere ↓</button>'
      : "");
}
function gaps() {
  const y = +$("gapYear").value,
    base = $("gapBase").value;
  const list = maxBy(
    ids
      .filter(
        (k) => inScope(k) && rec(k, y)[base] != null && rec(k, y).r != null,
      )
      .map((k) => [k, rec(k, y).r - rec(k, y)[base]]),
  );
  const w = Math.abs(list[0]?.[1]) || 1;
  $("gaps").innerHTML =
    `<p class="hint">${s.income ? "Inntekter" : "Utgifter"} i løpende kroner. De 15 største avvikene blant ${list.length} poster med begge beløp. Velg en post for å se endringene i løpet av året.</p>` +
    list
      .slice(0, 15)
      .map(([k, v]) => {
        const d = rec(k, y);
        return `<button class="gaprow" data-gap="${k}"><span><small>${code(k)} · ${esc(d.c)}</small><b>${esc(d.n)}</b></span><i><i style="width:${(Math.abs(v) / w) * 100}%;background:${v < 0 ? "#b6593d" : "#118979"}"></i></i>${tag(v)}</button>`;
      })
      .join("");
}
function restoreBudget() {
  if (!location.hash) return;
  try {
    const v = JSON.parse(sessionStorage.getItem("budgetSelection"));
    if (
      !v ||
      !years.includes(v.a) ||
      !years.includes(v.b) ||
      v.a >= v.b ||
      !["b", "r"].includes(v.key)
    )
      return;
    Object.assign(s, {
      a: v.a,
      b: v.b,
      key: v.key,
      income: !!v.income,
      core: !!v.core,
      real: !!v.real,
    });
    lastBudget = v.lastBudget || 2027;
    $("price").value = String(+s.real);
    $("scope").value = String(+s.core);
  } catch {}
}
window.budgetLink = () =>
  "budsjett/" +
  s.b +
  "/" +
  (s.income ? "inn" : "ut") +
  "//" +
  (s.core ? "kjerne" : "alle");
function render() {
  charts = [];
  selected = null;
  s.limit = 35;
  s.b = Math.min(s.key === "b" ? 2027 : 2025, s.b);
  s.a = Math.min(s.b - 1, s.a);
  try {
    sessionStorage.setItem(
      "budgetSelection",
      JSON.stringify({ ...s, lastBudget }),
    );
  } catch {}
  window.updateSite?.();
  $("start").innerHTML = yrs(2010, s.b - 1, s.a);
  $("end").innerHTML = yrs(s.a + 1, s.key === "b" ? 2027 : 2025, s.b);
  tabs(
    "side",
    [
      ["out", "Utgifter"],
      ["in", "Inntekter"],
    ],
    s.income ? "in" : "out",
  );
  tabs(
    "basis",
    [
      ["b", "Budsjett"],
      ["r", "Regnskap"],
    ],
    s.key,
  );
  tabs(
    "level",
    [
      ["chapter", "Kapitler"],
      ["post", "Poster"],
    ],
    s.level,
  );
  rows = groups();
  total = sum(ids.filter(inScope));
  budgetYears();
  overview();
  filter();
  $("gapYear").innerHTML = yrs(2010, 2025, Math.min(s.b, 2025));
  gaps();
}

function modal(title, sub, html) {
  $("inside").innerHTML =
    `<div class="top"><div><small>${esc(sub)}</small><h2>${esc(title)}</h2></div><button id="close" aria-label="Lukk">×</button></div><div class="pad">${html}</div>`;
  if (!$("dialog").open) $("dialog").showModal();
}
function analysis(series, k = null) {
  const m = metrics(series),
    avail = years.filter(
      (y) => y >= s.a && y <= s.b && series[y]?.[s.key] != null,
    );
  if (!avail.length)
    return "<p>Koden mangler i valgt periode eller grunnlag. Se tidslinjen for tilgjengelige år.</p>";
  const br = k ? breaks(k) : [];
  const steps = maxBy(
    avail
      .filter((y) => avail.includes(y - 1))
      .map((y) => [
        y,
        money(series[y][s.key], y) - money(series[y - 1][s.key], y - 1),
      ]),
  );
  const real =
    m.from != null && m.to != null
      ? m.to - (m.from * cpi(s.b)) / cpi(s.a)
      : null;
  let html =
    '<div class="stats">' +
    [
      [s.a + " · " + price(), kr(m.start)],
      [s.b, kr(m.to)],
      [s.real ? "Utover KPI" : "Nominelt", tag(m.delta)],
      [
        br.length ? "Sjekk brudd" : "Endring",
        br.length ? "–" : tag(m.pct, true),
      ],
    ]
      .map(([t, v]) => `<div><small>${t}</small><b>${v}</b></div>`)
      .join("") +
    "</div>";
  if (br.length)
    html += `<p class="warning">Navn eller dekning endres i ${br.join(", ")}. Differansen gjelder nummeret. Sjekk formålet i årstabellen før du tolker den som vekst eller kutt.</p>`;
  if (real != null) {
    const nominal = m.to - m.from;
    html += `<p>Fra ${s.a} til ${s.b} er den nominelle endringen ${tag(nominal)} kr. For å følge KPI måtte beløpet endres med ${tag(nominal - real)} kr. Differansen utover prisvekst er ${tag(real)} kr.</p>`;
  } else
    html += `<p>Innenfor utvalget finnes tall for ${avail.join(", ")}. Manglende endepunkt kan skyldes flytting, oppstart eller avslutning. Det er ikke satt lik null.</p>`;
  if (steps.length)
    html += `<p>Størst utslag mellom to påfølgende år var ${tag(steps[0][1])} fra ${steps[0][0] - 1} til ${steps[0][0]} i ${price()}.</p>`;
  if (k && steps.length && steps[0][1] !== 0) {
    const y = steps[0][0],
      ref = refs.posts[y]?.[k],
      z = series[y],
      prev = series[y - 1];
    if (s.key === "r" && prev.f != null && z.f != null) {
      const plan = money(z.f, y) - money(prev.f, y - 1),
        rest = steps[0][1] - plan;
      html +=
        "<p>Endringen i endelig budsjett utgjør " +
        tag(plan) +
        " kr av dette. Resten, " +
        tag(rest) +
        " kr, er endringen i avviket mellom regnskap og endelig budsjett.</p>";
    }
    if (ref)
      html +=
        '<p class="hint">' +
        link(ref[2] || ref[0], "Les forslaget for " + y) +
        (ref[2] ? " · Automatisk treff om " + refs.topics[ref[1]] : "") +
        ". Forslaget og vedtaket kan avvike.</p>";
  }
  if (k && m.to != null) {
    const t = sum(ids.filter((x) => chapter(x) === chapter(k)))[s.b]?.[s.key];
    if (t > 0 && m.to > 0)
      html += `<p>Posten tilsvarer ${fmt((100 * m.to) / t, 2)} % av kapittel ${chapter(k)} i ${s.b} med alle poster medregnet.</p>`;
  }
  return html;
}
function chapterView(ch, all = false) {
  selected = null;
  charts.length = 1;
  const keys = ids.filter(
    (k) => chapter(k) === ch && (all || !s.core || core(k)),
  );
  const series = sum(keys),
    title = describe(keys, true).name;
  const list = keys
    .map((id) => describe([id]))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  modal(
    title,
    "Kapittel " +
      ch +
      " · " +
      basis() +
      " · " +
      (all || !s.core ? "Alle poster" : "Avgrenset"),
    analysis(series) +
      chart(series, years) +
      '<h3>Hva driver endringen?</h3><p class="hint">Sortert etter utslag i kroner. Koder uten begge endepunkter er rangert etter beløpet som finnes. ¹ Gjelder de to valgte endepunktene.</p>' +
      table(list, list.length),
  );
  $("dialog").scrollTop = 0;
}
const dfo = (y) =>
  db.sources[
    "inputs/statsregnskapet_" +
      (y === 2026 ? "hittil_i_aar" : "aar_" + y) +
      ".zip"
  ];
function context(k, y) {
  const note = db.context[k],
    items = events.filter(([keys]) => keys.includes(k));
  let text = "<h3>Hva kan forklare endringen?</h3>";
  for (const [, date, msg, url] of items)
    text += `<p><b>${date} · </b>${msg} ${link(url, "Kilde")}</p>`;
  if (note)
    text += `<p><b>Bakgrunn for budsjettperioden 2018–2026 · </b>${esc(note[0])} ${note[1].map((u, i) => link(u, "Kilde " + (i + 1))).join(" ")}</p>`;
  if (!items.length && !note)
    text +=
      "<p>Ingen særskilt årsak er bekreftet for denne koden her. Se postomtalen og kontofordelingen nedenfor. Endring i beløp alene viser ikke hva som utløste den.</p>";
  const history = years
    .filter((z) => rec(k, z).b != null || rec(k, z).r != null)
    .map((z) => {
      const q = refs.posts[z]?.[k],
        a = refs.chapters[z]?.[chapter(k)];
      return q || a
        ? pair(
            z + " · " + link(q?.[0] || a, q ? "Postomtale" : "Kapittelomtale"),
            q?.[2] ? link(q[2], refs.topics[q[1]]) : "",
          )
        : "";
    })
    .join("");
  const ref = refs.posts[y]?.[k],
    u = db.sources,
    rep = refs.reports[y]?.[k];
  if (ref?.[2])
    text += `<p class="hint">Automatisk teksttreff i forslaget for ${y} om ${link(ref[2], refs.topics[ref[1]])}. Kontroller sammenhengen. Omtalen kan gjelde andre år eller tiltak.</p>`;
  const sources = [
    link(u[y + ".pdf"], "Vedtatt budsjett"),
    link(
      ref?.[0] || refs.chapters[y]?.[chapter(k)],
      ref ? "Forslag for posten" : "Forslag for kapitlet",
    ),
    link(u["inputs/" + y + ".html"], "Årsregnskap"),
    link(
      rep || u["inputs/" + y + "-comment.html"],
      rep ? "Omtalt i regnskapet" : "Departementenes merknader",
    ),
    link(dfo(y), "DFØ · ZIP"),
  ];
  return (
    text +
    `<b>Kilder for ${y}</b><div class="links">${sources.filter(Boolean).join("")}</div>` +
    (history
      ? '<details><summary>Se departementets omtale år for år</summary><p class="hint">Prop. 1 S er regjeringens forslag. Temalenkene er automatiske teksttreff i omtalen.</p>' +
        history +
        "</details>"
      : "")
  );
}
function distribution(dict, title) {
  const rows = maxBy(Object.entries(dict)),
    peak = Math.abs(rows[0]?.[1]) || 1;
  const bars = (list) =>
    list
      .map(
        ([name, v]) =>
          `<div class="dist"><span>${esc(name || "Uspesifisert")}</span><b>${kr(v)}</b><i class="${v < 0 ? "negative" : ""}" style="width:${(Math.abs(v) / peak) * 100}%"></i></div>`,
      )
      .join("");
  return (
    "<div><h4>" +
    title +
    "</h4>" +
    bars(rows.slice(0, 5)) +
    (rows.length > 5
      ? "<details><summary>Vis " +
        (rows.length - 5) +
        " til</summary>" +
        bars(rows.slice(5)) +
        "</details>"
      : "") +
    "</div>"
  );
}
function drivers(k, a, b) {
  const start = db.arts[a][k][1],
    end = db.arts[b][k][1];
  return maxBy(
    [...new Set([...Object.keys(start), ...Object.keys(end)])].map((t) => [
      t,
      (end[t] || 0) - ((start[t] || 0) * cpi(b)) / cpi(a),
    ]),
  );
}
function postingDrivers(k) {
  const valid = years.filter(
    (y) =>
      y >= s.a &&
      y <= s.b &&
      y <= 2025 &&
      db.arts[y]?.[k] &&
      rec(k, y).r != null,
  );
  if (valid.length < 2) return "";
  const a = valid[0],
    b = valid.at(-1),
    diff = rec(k, b).r - (rec(k, a).r * cpi(b)) / cpi(a);
  return `<details class="decomp"><summary>Hvilke kontoer drev endringen i regnskapet? · ${a}–${b}</summary><p>Posten endret seg med ${tag(diff)} kr i ${b}-kroner mellom første og siste hele regnskapsår med kontodata i utvalget. Positive bidrag trekker beløpet opp, negative trekker det ned.</p>${distribution(Object.fromEntries(drivers(k, a, b)), "Bidrag per artskonto i " + b + "-kroner")}<p class="hint">Kontoer uten føringer i ett regnskap bidrar med hele beløpet fra det andre året. Navneendringer og nye kontoplaner kan flytte beløp mellom linjene. Sammenlign formålet i begge år.</p></details>`;
}
function ledger(k, y) {
  const r = rec(k, y),
    arts = db.arts[y]?.[k],
    prev = db.arts[y - 1]?.[k];
  let h = `<h3 id="ledger">${k >= 300000 ? "Hva ble inntektsført?" : "Hvor gikk pengene?"} · ${y}</h3>`;
  if (r.r != null) {
    h +=
      '<div class="bridge"><div>' +
      pair("Opprinnelig budsjett", kr(r.b)) +
      (r.b != null ? pair("Endret gjennom året", tag(r.f - r.b)) : "") +
      pair("Endelig budsjett", kr(r.f), "sum") +
      pair("Avvik fra endelig", tag(r.r - r.f)) +
      pair("Regnskap", kr(r.r), "sum") +
      "</div><div>";
    if (k < 300000)
      h +=
        pair("Overført inn", kr(r.t)) +
        pair("Disponibelt", kr(r.a)) +
        pair("Overført videre", kr(r.u));
    if (r.b != null)
      h += pair("Regnskap minus opprinnelig", tag(r.r - r.b), "sum");
    h += "</div></div>";
    if (r.b != null && r.r !== r.b)
      h += `<p>Regnskapet var ${kr(Math.abs(r.r - r.b))} kr ${r.r > r.b ? "over" : "under"} den opprinnelige rammen. ${Math.abs(r.f - r.b) > Math.abs(r.r - r.f) ? "Den største delen av utslaget kom da budsjettet ble endret med " + tag(r.f - r.b) + " kr." : "Avviket fra det endelige budsjettet var " + tag(r.r - r.f) + " kr."}</p>`;
    h +=
      '<p class="hint">Løpende kroner. Avvik fra endelig budsjett kan blant annet henge sammen med overføringer og fullmakter. Avvik alene viser ikke om midlene er brukt i tråd med vedtaket.</p>';
  } else if (r.partial != null)
    h += `<p class="warning"><b>Januar–oktober 2026 · ${kr(r.partial)} kr</b> bokført. Delåret holdes utenfor alle helårssammenligninger.</p>`;
  else
    h +=
      "<p>" +
      (y >= 2026
        ? "Årsregnskap er ikke tilgjengelig."
        : "Ingen regnskapslinje for dette nummeret i valgt år.") +
      "</p>";
  if (!arts)
    return (
      h +
      '<p class="hint">' +
      (y < 2014
        ? "Virksomhet og artskonto er tilgjengelig fra 2014."
        : "Ingen fordeling på virksomhet og konto i uttrekket for dette året.") +
      "</p>"
    );
  const top = maxBy(Object.entries(arts[1]))[0];
  if (top)
    h += `<p>Størst beløp i absoluttverdi er ført på <b>${esc(top[0])}</b> med ${kr(top[1])} kr.</p>`;
  if (prev && y < 2026) {
    const d = drivers(k, y - 1, y)[0];
    if (d)
      h += `<p>Største bidrag til endringen fra ${y - 1} i ${y}-kroner kom fra <b>${esc(d[0])}</b> med ${tag(d[1])} kr. Endret kontonavn eller kontering kan gi store utslag.</p>`;
  }
  return (
    h +
    '<div class="bridge">' +
    distribution(arts[0], "Virksomheten som bokførte") +
    distribution(arts[1], "Hva beløpet gjelder · artskonto") +
    '</div><p class="hint">To fordelinger av samme beløp i løpende kroner. Ikke legg dem sammen. Virksomheten er den som rapporterte til DFØ. Sluttmottaker eller leverandør er normalt ikke oppgitt. Minustall kan være motposteringer eller refusjoner.</p>'
  );
}
function relatedView(k) {
  let h = "<h3>Se sammenhenger</h3>";
  const group = related.find(([t, keys]) => keys.includes(k));
  if (group) {
    const [title, list] = group,
      keys = list.filter((x) => db.posts[x]),
      combined = metrics(sum(keys));
    h += `<div class="group"><b>${title}</b><p>${s.a} · ${kr(combined.start)} → ${s.b} · ${kr(combined.to)} &nbsp; ${tag(combined.delta)} (${price()})</p><div class="links">${keys.map((x) => `<button data-post="${x}">${code(x)}</button>`).join("")}</div><small>Sum av oppførte koder der de finnes. Innholdet kan ha endret seg.</small></div>`;
  }
  h += `<div class="links"><button data-chapter="${chapter(k)}" data-all="1">Se hele kapittel ${chapter(k)} →</button></div>
 <div class="compare"><label for="other">Sammenlign to poster · ${basis()}</label><input id="other" list="codes" placeholder="Navn eller kode, f.eks. 732.72" value="${other ? code(other) : ""}"><datalist id="codes"></datalist><button id="compare">Vis</button>${other ? '<button id="remove">Fjern</button>' : ""}</div><p class="hint" id="err"></p>`;
  if (other) {
    const m = metrics(db.posts[other]);
    h += `<p><b>${esc(label(other))}</b> · ${kr(m.start)} → ${kr(m.to)} · ${tag(m.delta)}</p>${chart(db.posts[k], years, db.posts[other])}<p class="hint">Samvariasjon betyr ikke at en post forårsaket endringen i den andre.</p>`;
  }
  return h;
}
function yearTable(k) {
  const values = years.map((y) => {
    const d = rec(k, y);
    return `<tr class="${y === year ? "active" : ""}"><td><button data-year="${y}">${y}</button></td><td>${kr(d.b)}</td><td>${kr(d.f)}</td><td>${kr(d.r)}</td><td>${d.b != null && d.r != null ? tag(d.r - d.b) : "–"}</td><td>${esc(d.c)} ${esc(d.n)}</td></tr>`;
  });
  return (
    '<div class="line"><h3>År for år · løpende kroner</h3><button id="export">Post som CSV ↓</button></div><div class="scroll"><table><thead><tr><th>År</th><th>Saldert</th><th>Endelig</th><th>Regnskap</th><th>Mot saldert</th><th>Kapittel og formål</th></tr></thead><tbody>' +
    values.reverse().join("") +
    "</tbody></table></div>"
  );
}
function inlineStages(k, y) {
  const box = $("postStages");
  box.ontoggle = async () => {
    if (!box.open || box.dataset.loaded) return;
    const body = box.querySelector("div");
    try {
      const data = await window.budgetStages.loadYear(String(y));
      if (!box.isConnected) return;
      const r = data.rows[k];
      if (!r) {
        body.textContent = "Ingen registrert post dette året.";
        return;
      }
      const values = r.slice(2, 6),
        peak = Math.max(1, ...values.filter(Number.isFinite).map(Math.abs));
      body.innerHTML =
        ["Saldert", "Etter vårsesjonen", "Nysaldert", "Regnskap"]
          .map((name, i) => {
            const value = values[i];
            return `<div class="postStep"><span>${name}</span><div><i style="width:${Number.isFinite(value) ? (100 * Math.abs(value)) / peak : 0}%"></i></div><b>${Number.isFinite(value) ? fmt(value, 0) + " kr" : "–"}</b></div>`;
          })
          .join("") +
        '<p class="hint">Løpende kroner. Strek betyr at beløpet mangler. Søylene viser beløpets størrelse uten fortegn.</p>';
      box.dataset.loaded = "1";
    } catch {
      body.textContent =
        "Årsfilen kunne ikke åpnes. Prøv igjen eller åpne budsjettløpet.";
    }
  };
}
function detail(k, fresh = true, focusYear = null) {
  if (!db.posts[k]) return;
  const series = db.posts[k],
    avail = years.filter((y) => series[y]);
  if (fresh) {
    other = 0;
    selected = k;
    year =
      focusYear ??
      avail.filter((y) => y <= s.b && series[y].r != null).at(-1) ??
      avail.filter((y) => y <= s.b).at(-1) ??
      avail.at(-1);
  }
  const d = rec(k, year),
    title = d.c ? d : latest(k);
  charts.length = 1;
  const h =
    `<div class="line"><b>${esc(d.n ?? "Ingen registrering dette året")}</b><label>Vis år <select id="year">${yrs(2010, 2027, year)}</select></label></div>
 <details id="postStages"><summary>Fra saldert budsjett til regnskap · ${year}</summary><div>Laster årsfil …</div></details>
 <div class="links"><a href="oversikt/index.html#budsjett/${year}/${k < 300000 ? "ut" : "inn"}/${k}">Hele budsjettløpet →</a><button id="jump">Til regnskapet ↓</button><button id="rel">Sammenlign poster ↓</button></div>
 <p class="hint">${basis()} · ${s.a}–${s.b} · Velg et år i grafen for å undersøke detaljene.</p>` +
    analysis(series, k) +
    chart(series, years) +
    context(k, year) +
    workforce.links(k, year) +
    ledger(k, year) +
    postingDrivers(k) +
    '<div id="relview">' +
    relatedView(k) +
    "</div>" +
    yearTable(k);
  modal(
    title.c,
    code(k) + " · " + (k < 300000 ? "Utgift" : "Inntekt") + " · " + year,
    h,
  );
  inlineStages(k, year);
  if (fresh) $("dialog").scrollTop = 0;
  $("other").oninput = () => {
    const q = $("other").value.trim().toLowerCase();
    $("codes").innerHTML = ids
      .filter(
        (x) =>
          x !== k &&
          (q ? searchText[x].includes(q) : chapter(x) === chapter(k)),
      )
      .slice(0, 65)
      .map((x) => opt(code(x), label(x)))
      .join("");
  };
  $("other").oninput();
}

function method() {
  selected = null;
  modal(
    "Metode og kilder",
    "27. desember 2026",
    `
 <h3>Hva sammenlignes?</h3>
 <p>Saldert budsjett er Stortingets opprinnelige vedtak. Årsregnskap er regnskapsført beløp i Meld. St. 3. Endelig budsjett er årets bevilgning i samme tabell. Disponible midler kan også omfatte overføringer fra tidligere år.</p>
 <p>Utgifter har kapittel under 3000. Standardutvalget utelater post 90–99 og kapitlene ${excluded.join(", ")}. Velg «Alle poster» for å se blant annet fond, lån og petroleum. Folketrygden er med i begge utvalg.</p>
 <h3>Kjøpekraft og sammenlignbarhet</h3>
 <p>Faste kroner = årets beløp × KPI i sluttåret / årets KPI. Samme prisbase brukes i hele grafen. Endring utover KPI = sluttbeløp − prisjustert startbeløp. KPI måler husholdningenes priser. Lønn, forsvarsmateriell og bygg kan utvikle seg annerledes. Tallene måler ikke tjenester per innbygger.</p>
 <p>${link("https://www.ssb.no/priser-og-prisindekser/konsumpriser/statistikk/konsumprisindeksen", "SSBs årsgjennomsnitt")} har 2025 som 100. For 2026 og 2027 brukes ${link("https://www.ssb.no/nasjonalregnskap-og-konjunkturer/konjunkturer/statistikk/konjunkturtendensene", "SSBs prognoser")} på 3,2 og 2,8 %. Endelige vekstrater kan bli annerledes.</p>
 <p>Kapittel og post er koblingsnøkkelen. Navneendring eller opphold utløser varsel på poster. Samme navn kan skjule oppgaveendringer. Når begge kilder finnes, vises budsjettets navn. Kapitler summerer registrerte poster hvert år. Ingen prosent ved null eller negativ startverdi. Manglende observasjoner vises med strek. I rangeringen vises ensidige poster med størrelsen på det observerte beløpet.</p>
 <h3>Årsaker og kilder</h3>
 <p>Beløpsforklaringer er beregnet fra tallene. Historiske kommentarer gjelder perioden som står oppgitt. Tematreff i departementenes forslag bygger på søkeord. Forslag og vedtak kan avvike. Ved manglende postlenke vises kapitlet der det er mulig. Årsregnskap er avrundet til tusen kroner. Fordelingene fra ${link("https://statsregnskapet.dfo.no/last-ned", "DFØ")} vises etter bokførende virksomhet og artskonto. Inntektenes fortegn er snudd i DFØ-uttrekket for å samsvare med årsregnskapet.</p>
 <div class="scroll"><table><thead><tr><th>År</th><th>KPI</th><th>Stortinget</th><th>Meld. St. 3</th><th>DFØ</th></tr></thead><tbody>${years
   .map(
     (y) =>
       `<tr><td>${y}</td><td>${fmt(cpi(y), y === 2027 ? 4 : 1)}${y >= 2026 ? "*" : ""}</td><td>${link(db.sources[y + ".pdf"], "Vedtatt")}</td><td>${link(db.sources["inputs/" + y + ".html"], "Regnskap")}</td><td>${link(dfo(y), y === 2026 ? "Jan.–okt.¹" : "Årsfil")}</td></tr>`,
   )
   .reverse()
   .join("")}</tbody></table></div>
 <p>* Prognose. ¹ Lenken går til en løpende oppdatert fil og kan vise en nyere periode.</p>`,
  );
  $("dialog").scrollTop = 0;
}
function download(name, lines) {
  const quote = (v) =>
    '"' +
    (typeof v === "number"
      ? String(v).replace(".", ",")
      : String(v ?? "")
          .replace(/^[=+@-]/, "'$&")
          .replaceAll('"', '""')) +
    '"';
  const csv = lines.map((r) => r.map(quote).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function exportPost() {
  const k = selected;
  download("post-" + code(k), [
    [
      "År",
      "Kode",
      "Kapittel",
      "Post",
      "KPI",
      "Saldert kr",
      "Endelig kr",
      "Regnskap kr",
      "Overført inn",
      "Overført ut",
      "Jan–okt 2026 kr",
      "Kilde budsjett",
      "Kilde regnskap",
      "Omtale",
    ],
    ...years.map((y) => {
      const d = rec(k, y);
      return [
        y,
        code(k),
        d.c,
        d.n,
        cpi(y),
        d.b,
        d.f,
        d.r,
        d.t,
        d.u,
        d.partial,
        db.sources[y + ".pdf"],
        db.sources["inputs/" + y + ".html"],
        refs.posts[y]?.[k]?.[0] || refs.chapters[y]?.[chapter(k)],
      ];
    }),
  ]);
}
function exportList() {
  download("stat-" + s.a + "-" + s.b, [
    [
      "Grunnlag",
      "Kode",
      "Kapittel",
      "Navn",
      s.a + " i " + price(),
      s.b + " kr",
      "Differanse kr",
      "Prosent",
      "Status",
    ],
    ...visible.map((o) => [
      basis(),
      o.c ? o.id : code(o.id),
      o.title,
      o.name,
      o.start,
      o.to,
      o.delta,
      o.warn ? null : o.pct,
      types[o.kind],
    ]),
  ]);
}
function lookup() {
  const q = $("lookup").value.trim().toLowerCase(),
    target = $("matches");
  if (!q || !ids) {
    target.hidden = true;
    return;
  }
  const found = ids.filter((k) =>
    q.split(/\s+/).every((t) => searchText[k].includes(t)),
  );
  const exact = (k) =>
    code(k) === q || String(k) === q ? 2 : code(k).startsWith(q) ? 1 : 0;
  found.sort((a, b) => exact(b) - exact(a) || a - b);
  target.innerHTML = found.length
    ? found
        .slice(0, 25)
        .map(
          (k) => '<button data-post="' + k + '">' + esc(label(k)) + "</button>",
        )
        .join("")
    : "<p>Ingen treff. Prøv et annet navn eller nummer.</p>";
  target.hidden = false;
}
$("lookup").oninput = lookup;
$("lookup").onclick = lookup;
$("lookup").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("matches").querySelector("button")?.click();
  }
  if (e.key === "Escape") $("matches").hidden = true;
};
document.addEventListener("click", (e) => {
  if (!e.target.closest(".finder")) $("matches").hidden = true;
});
function annual(y) {
  year = y;
  detail(selected, false);
}
function chartEvent(e) {
  const t = e.target.dataset;
  if (t?.chart != null && charts[t.chart])
    $("read" + t.chart).innerHTML = charts[t.chart].read(+t.i);
}
document.addEventListener("pointerover", chartEvent);
document.addEventListener("focusin", chartEvent);
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "other") {
    e.preventDefault();
    $("compare").click();
  }
  if (e.key === "Enter" && e.target.dataset.chart && selected)
    annual(charts[e.target.dataset.chart].range[e.target.dataset.i]);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("button,rect");
  if (!b) return;
  const t = b.dataset;
  if (t.side) {
    s.income = t.side === "in";
    render();
  }
  if (t.level) {
    s.level = t.level;
    render();
  }
  if (t.basis && s.key !== t.basis) {
    if (s.key === "b") lastBudget = s.b;
    else s.b = Math.max(s.a + 1, lastBudget);
    s.key = t.basis;
    render();
  }
  if (t.chart != null && selected) annual(charts[t.chart].range[t.i]);
  if (t.post) {
    $("matches").hidden = true;
    detail(+t.post);
  }
  if (t.gap) {
    detail(+t.gap, true, +$("gapYear").value);
    $("ledger").scrollIntoView();
  }
  if (t.year) {
    annual(+t.year);
    $("dialog").scrollTop = 0;
  }
  if (t.chapter) chapterView(+t.chapter, !!t.all);
  switch (b.id) {
    case "info":
      if (!$("audit").hidden) {
        location.hash = "#revisjon/metode";
        break;
      }
      if (!$("komm").hidden) $("kmSource").click();
      else if (!$("staff").hidden) $("wfsource").click();
      else if (db && refs) method();
      break;
    case "close":
      $("dialog").close();
      break;
    case "jump":
      $("ledger").scrollIntoView();
      break;
    case "rel":
      $("relview").scrollIntoView();
      break;
    case "more":
      s.limit += 75;
      filter();
      break;
    case "csv":
      exportList();
      break;
    case "export":
      exportPost();
      break;
    case "remove":
      other = 0;
      detail(selected, false);
      break;
    case "compare": {
      const k = Number($("other").value.trim().replace(/[., ]/g, ""));
      if (k === selected || !db.posts[k])
        $("err").textContent =
          "Velg en annen gyldig kode, for eksempel 440.01.";
      else {
        other = k;
        detail(selected, false);
        $("relview").scrollIntoView();
      }
    }
  }
});
$("dialog").onclose = () => {
  if (!$("dialog").open) {
    selected = null;
    charts.length = 1;
  }
};
document.addEventListener("change", (e) => {
  const t = e.target;
  switch (t.id) {
    case "gapYear":
    case "gapBase":
      gaps();
      break;
    case "year":
      annual(+t.value);
      break;
    case "start":
      s.a = +t.value;
      render();
      break;
    case "end":
      s.b = +t.value;
      render();
      break;
    case "scope":
      s.core = !!+t.value;
      render();
      break;
    case "price":
      s.real = !!+t.value;
      render();
      break;
    case "filter":
    case "sort":
      s.limit = 35;
      filter();
      break;
  }
});
$("search").oninput = () => {
  s.limit = 35;
  filter();
};
async function decode(key) {
  if (!window[key]) {
    const files = document.querySelectorAll(
      'script[data-lazy^="data/' + key + '"]',
    );
    await Promise.all(
      Array.from(
        files,
        ({ dataset }) =>
          new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.async = false;
            script.src = dataset.lazy;
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
          }),
      ),
    );
  }
  const bytes = Uint8Array.from(atob(window[key]), (c) => c.charCodeAt(0));
  window[key] = null;
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
async function init() {
  [db, refs] = await Promise.all(["coreData", "refsData"].map(decode));
  ids = Object.keys(db.posts).map(Number);
  ids.forEach((k) => {
    searchText[k] = [
      k,
      code(k),
      ...Object.values(db.posts[k]).map((t) => t.c + " " + t.n),
    ]
      .join(" ")
      .toLowerCase();
  });
  $("filter").innerHTML =
    opt("", "Alle endringer", true) +
    Object.entries(types)
      .filter(([k]) => k !== "none")
      .map(([v, t]) => opt(v, t))
      .join("");
  restoreBudget();
  render();
  $("loading").hidden = true;
  $("page").hidden = false;
  await workforce.init();
  function showSelectedPost() {
    const post = location.hash.match(/^#budsjett\/(\d+)$/);
    if (post && db.posts[+post[1]]) detail(Number(post[1]));
    else if ($("dialog").open) $("dialog").close();
  }
  window.addEventListener("hashchange", showSelectedPost);
  showSelectedPost();
}
init().catch((e) => {
  console.error(e);
  $("loading").textContent =
    "Kunne ikke åpne tallene. Bruk en oppdatert nettleser og kontroller at datafilene følger med.";
});
