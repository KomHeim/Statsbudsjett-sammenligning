"use strict";
const profileMetrics = {
  FGK9: ["Totalt_antall_brukere", "staff", "12209_3"],
  253: ["12292_37", "12209_11", "12293_2"],
  254: ["12292_9", "12292_13", "12292_24"],
  232: ["nurse", "infant"],
  234: ["12292_18", "12209_12"],
  241: ["12005_14", "12005_4"],
  0: ["13502_1", "13502_4", "13502_5"],
  1: ["12255_7", "12255_6", "12255_4"],
  2: ["12280_8", "12280_7"],
  3: ["14019_0", "14019_3"],
  5: ["13135_7", "13135_8"],
  6: ["14304_6", "14304_8"],
  8: ["11816_1", "11816_3"],
  9: ["11791_4", "11791_3"],
  11: ["12195_5", "12195_1"],
  12: ["11997_10", "11997_9"],
};
async function loadProfile() {
  await new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "profiles-data.js";
    s.onload = resolve;
    s.onerror = reject;
    document.head.append(s);
  });
  const bytes = Uint8Array.from(atob(window.profileData), (v) =>
    v.charCodeAt(0),
  );
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
function drawProfile(host, years, series) {
  const active = series.filter((s) => s.on);
  if (!active.length) {
    host.innerHTML = tip("Velg en linje for å vise utviklingen.");
    return;
  }
  const width = Math.max(280, host.clientWidth),
    height = width < 500 ? 190 : 228;
  const values = active.flatMap((s) => s.index).filter(Number.isFinite);
  const bottom = Math.min(100, ...values),
    top = Math.max(100, ...values);
  const step = Math.max(1, Math.ceil((top - bottom) / 4)),
    low =
      100 -
      Math.max(
        bottom === 100 && top === 100 ? 2 : 0,
        Math.ceil((100 - bottom) / step),
      ) *
        step;
  const high = Math.max(
    low + 4 * step,
    100 + Math.ceil((top - 100) / step) * step,
  );
  const x = (i) => 48 + (i * (width - 70)) / (years.length - 1),
    y = (v) => 14 + ((high - v) * height) / (high - low);
  let svg = "";
  for (let v = low; v <= high; v += step)
    svg += `<path d="M48 ${y(v)} H${width - 22}" stroke="var(--muted)" opacity="${v === 100 ? 0.65 : 0.2}"/><text x="40" y="${y(v) + 4}" text-anchor="end">${fmt(v, 0)}</text>`;
  years.forEach((year, i) => {
    if (i === 0 || i === years.length - 1 || x(i) - x(i - 1) > 38)
      svg += `<text x="${x(i)}" y="${height + 37}" text-anchor="middle">${year}</text>`;
  });
  for (const s of active) {
    s.index.forEach((v, i) => {
      if (v == null) return;
      const prev = s.index[i - 1];
      svg += `<g stroke="${s.color}">${prev == null ? "" : `<path d="M${x(i - 1)} ${y(prev)} L${x(i)} ${y(v)}" stroke-width="2.7" stroke-dasharray="${s.id === "unit" ? "7 4" : "none"}"/>`}<circle cx="${x(i)}" cy="${y(v)}" fill="var(--card)" r="4" stroke-width="2.5"><title>${esc(s.title)} · ${years[i]} · ${s.format(s.values[i])}</title></circle></g>`;
    });
  }
  host.innerHTML = `<svg role="img" aria-label="Utvikling fra ${years[0]} til ${years.at(-1)}, indeks. Tallene står under År for år." viewBox="0 0 ${width} ${height + 46}" width="100%" fill="var(--muted)" font-size="12">${svg}</svg>`;
}
async function bindTownProfile(host, k, g, a, b) {
  let ssb, kpr, data;
  try {
    [ssb, kpr, data] = await Promise.all(
      ["ssb", "kpr", "profiles"].map((key) => {
        if (!historyCache.has(key))
          historyCache.set(
            key,
            (key === "profiles" ? loadProfile() : historyLoad(key)).catch(
              (e) => {
                historyCache.delete(key);
                throw e;
              },
            ),
          );
        return historyCache.get(key);
      }),
    );
  } catch {
    host.innerHTML =
      tip("Kunne ikke åpne kommuneprofilen. Last siden på nytt.") +
      menu(link("#historikk/ssb", "Åpne enkeltserier"));
    return;
  }
  if (host !== $("history")) return;
  const { rows, groups } = data,
    { names } = ssb;
  if (!Object.hasOwn(names, k)) k = "1506";
  if (!groups.includes(g)) g = "253";
  const all = Array.from({ length: 11 }, (_, i) => String(2015 + i));
  if (!all.includes(a) || !all.includes(b) || a >= b) {
    a = "2024";
    b = "2025";
  }
  const years = all.filter((y) => y >= a && y <= b),
    period = a + "/" + b;
  const route = (code = k, area = g, time = period) =>
    "#historikk/kommune/" + code + "/" + area + "/" + time;
  if (location.hash !== route()) {
    history.replaceState(null, "", route());
    window.updateSite();
  }
  const areaNames = {
    4: "Administrasjon",
    7: "Næringsforvaltning",
    10: "Kirke",
  };
  for (const field of Object.values(ssb.fields)) areaNames[field[3]] = field[4];
  const stats = (code, y) => rows[code]?.[y] || {};
  const expense = (code, y, area = g) =>
    stats(code, y).other?.[area] ?? ssb.costs[code]?.[y]?.[area];
  const per = (v, n) => (Number.isFinite(v) && n > 0 ? v / n : null);
  const annual = (id, title, unit, get, breaks = [], url = "") => {
    const values = years.map((y) => get(y, k) ?? null),
      start = values[0],
      end = values.at(-1);
    const boundary = breaks.find((t) => a < t && b >= t);
    const diff =
      boundary || start == null || end == null
        ? "–"
        : unit === "%"
          ? (end > start ? "+" : "") + fmt(end - start, 2) + " pp."
          : delta(change(start, end));
    const index = values.map((v, i) =>
      start > 0 && v != null && (!boundary || years[i] < boundary)
        ? (100 * v) / start
        : null,
    );
    const format = (v) =>
      v == null
        ? "–"
        : unit === "kr"
          ? money(v)
          : fmt(v, 2) + (unit ? " " + unit : "");
    return {
      id,
      title,
      unit,
      values,
      start,
      end,
      index,
      boundary,
      diff,
      format,
      url,
      get,
    };
  };
  const breaks = g === "254" ? [2024] : [];
  const cost = annual(
    "gross",
    "Brutto driftsutgifter",
    "kr",
    (y, c) => expense(c, y),
    breaks,
  );
  const pay = annual(
    "pay",
    "Lønnsutgifter",
    "kr",
    (y, c) => stats(c, y).pay?.[groups.indexOf(g)],
    breaks,
  );
  const fields = entries(ssb.fields).filter(([, f]) => f[3] === g);
  const metrics = fields.map(([id, [label, unit, url, , , note, bounds]]) =>
    annual(
      id,
      label.split(" · ").at(-1),
      unit === "se måltall" ? "" : unit,
      (y, c) => ssb.rows[c]?.[y]?.[id],
      [
        ...new Set([
          ...(bounds || []),
          ...(["253", "254", "234"].includes(g) && id.startsWith("12292")
            ? [2019]
            : []),
        ]),
      ].sort(),
      url,
    ),
  );
  if (g === "FGK9")
    metrics.push(
      annual(
        "Totalt_antall_brukere",
        "Brukere av omsorgstjenester",
        "brukere",
        (y, c) => kpr.rows[c]?.[y]?.Totalt_antall_brukere,
        [],
        kpr.fields.Totalt_antall_brukere[2],
      ),
    );
  const context = [
    ["pop", "Innbyggere"],
    ["old", "Innbyggere fra 80 år"],
    ...(g === "FGK9"
      ? [
          ["staff", "KS-årsverk uten vikarer"],
          ["share", "Heltidsandel", "%"],
          ["care", "Årsverk i omsorgen (SSB)"],
          ["agency", "Innleide sykepleiere", "kr"],
        ]
      : []),
  ].map(([id, t, u = ""]) => annual(id, t, u, (y, c) => stats(c, y)[id]));
  const main = (profileMetrics[g] || [])
    .map((id) => [...metrics, ...context].find((s) => s.id === id))
    .filter(Boolean);
  const unit = ["253", "254"].includes(g)
    ? annual(
        "unit",
        g === "253" ? "Kroner per oppholdsdøgn" : "Kroner per bruker",
        "kr",
        (y, c) => per(expense(c, y), main[0].get(y, c)),
        [2019, ...breaks],
      )
    : null;
  const resident = annual(
    "resident",
    "Kroner per innbygger",
    "kr",
    (y, c) => per(expense(c, y), stats(c, y).pop),
    breaks,
  );
  const series = [cost, ...main, ...(unit ? [unit] : []), pay];
  series.forEach((s, i) => {
    s.color =
      s === pay
        ? "#997128"
        : s === unit
          ? "#a53058"
          : ["var(--teal)", "var(--blue)", "#c15d11", "#8662c7"][i];
    s.on =
      (s !== pay || !main.length) && s.index.some((v, i) => i > 0 && v != null);
  });
  const first = all.find((y) => expense(k, y) != null);
  const periods = [
    ...new Set(["2024/2025", "2020/2025", "2017/2025", "2015/2025", period]),
  ];
  const filters = `<div class="pf-select">${select(
    "pfTown",
    entries(names).sort((a, b) => a[1].localeCompare(b[1], "nb")),
    k,
    "Kommune",
  )}${select(
    "pfArea",
    groups.map((id) => [id, areaNames[id]]),
    g,
    "Tjenesteområde",
  )}${select("pfPeriod", [...periods.map((t) => [t, t.replace("/", "–")]), ["custom", "Egendefinert …"]], period, "Periode")}</div><div id="pfCustom" hidden>${[
    "Fra",
    "Til",
  ]
    .map((label, i) =>
      select(
        "pf" + i,
        all.map((y) => [y, y]),
        i ? b : a,
        label,
      ),
    )
    .join(
      "",
    )}<button id="pfApply">Vis perioden</button><span role="alert"></span></div>`;
  const drill = (title, body) =>
    `<details><summary>${title}</summary>${body}</details>`;
  const compare = (list) =>
    table(
      ["Måltall", a, b, "Endring"],
      list.map((s) => [
        s.url ? link(s.url, s.title) : esc(s.title),
        s.format(s.start),
        s.format(s.end),
        s.diff,
      ]),
    );

  const changeText = (s) =>
    s.diff === "–" ? "" : `${esc(s.title)} <b>${s.diff}</b>`;
  const summary = [cost, main[0], unit]
    .filter(Boolean)
    .map(changeText)
    .filter(Boolean)
    .join(" · ");
  const quality = main.slice(1).map(changeText).filter(Boolean).join(" · ");
  const interpretation =
    unit && unit.diff !== "–" && main[0].diff !== "–"
      ? tip(
          (main[0].end > main[0].start
            ? "Flere"
            : main[0].end < main[0].start
              ? "Færre"
              : "Like mange") +
            (g === "253" ? " oppholdsdøgn" : " brukere") +
            (unit.end === unit.start
              ? " med uendret"
              : unit.end < unit.start
                ? " og lavere"
                : " og høyere") +
            " kostnad per " +
            (g === "253" ? "døgn" : "bruker") +
            ". Det sier alene lite om kvaliteten.",
        )
      : "";
  const boundaries = [
    ...new Set([...metrics, cost].map((s) => s.boundary).filter(Boolean)),
  ];
  const warnings =
    (first && a < first
      ? tip(
          `Regnskap for ${esc(names[k])} er tilgjengelig fra ${first}. Tidligere kommunegrenser kan avvike. ${first < b ? link(route(k, g, first + "/" + b), "Vis " + first + "–" + b) : ""}`,
        )
      : "") +
    (boundaries.length
      ? tip(
          "Seriebrudd i " +
            boundaries.join(", ") +
            ". Berørte linjer stopper før bruddet. Alle råtall vises under «År for år»." +
            (g === "254"
              ? " Fra 2024 erstattes funksjon 254 av 257 og 258."
              : ""),
        )
      : "");

  const ref = unit || resident;
  const peers = (stats(k, b).peers || [])
    .filter((code) => ref.get(b, code) != null)
    .sort((x, y) => ref.get(b, x) - ref.get(b, y));
  const median =
    peers.length >= 5
      ? (ref.get(b, peers[Math.floor((peers.length - 1) / 2)]) +
          ref.get(b, peers[Math.floor(peers.length / 2)])) /
        2
      : null;
  const nationwide = Object.keys(rows).filter(
    (code) => ref.get(b, code) != null,
  );
  const sum = (f) => nationwide.reduce((acc, c) => acc + f(c), 0);
  const pooled = per(
    sum((c) => expense(c, b)),
    sum((c) => (unit ? main[0].get(b, c) : stats(c, b).pop)),
  );
  const benchmark = `${ref.title} i ${b} · ${ref.format(ref.end)} · Samlet for ${nationwide.length} kommuner ${ref.format(pooled)} · Median blant lignende kommuner ${ref.format(median)}`;
  const comparison =
    tip(benchmark) +
    tip(
      "Utvalget bygger på folketall og andel fra 80 år. Minst fem kommuner kreves for medianen. Lavere kostnad kan også skyldes andre behov eller lavere dekning.",
    ) +
    table(
      [
        "Kommune",
        ref.title,
        "Innbyggere",
        "80+",
        ...(main[0] ? [esc(main[0].title)] : []),
      ],
      [k, ...peers].map((c) => [
        link(route(c), names[c]),
        ref.format(ref.get(b, c)),
        fmt(stats(c, b).pop),
        stats(c, b).old == null
          ? "–"
          : pct(100 * per(stats(c, b).old, stats(c, b).pop)),
        ...(main[0] ? [main[0].format(main[0].get(b, c))] : []),
      ]),
    );
  const list = [
    cost,
    pay,
    resident,
    ...(unit ? [unit] : []),
    ...metrics,
    ...context,
  ];
  exportData = years.map((år, i) => ({
    kommune: names[k],
    kode: k,
    område: areaNames[g],
    år,
    ...Object.fromEntries(
      list.map((s) => [
        s.title +
          (s.unit ? " (" + (s.unit === "kr" ? "2025-kr" : s.unit) + ")" : ""),
        s.values[i],
      ]),
    ),
  }));
  const details =
    drill(
      "Hvor gikk pengene?",
      compare([cost, pay, resident, ...(unit ? [unit] : [])]) +
        menu(old("kommuner/" + k + "/" + period, "Se hele kommuneregnskapet")),
    ) +
    drill(
      "Bemanning og lønn",
      compare([pay, ...context.slice(2)]) +
        tip(
          "Lønnsutgifter påvirkes av både lønnsnivå, stillinger og overtid. De viser ikke alene om grunnbemanningen økte." +
            (g === "FGK9"
              ? " KS og SSB har ulik avgrensning. Innleie gjelder sykepleiere."
              : " Se samlet bemanning for helse og omsorg på tvers av tjenester."),
        ) +
        (g === "FGK9"
          ? ""
          : menu(link(route(k, "FGK9"), "Helse og omsorg samlet"))),
    ) +
    drill(
      "Hvordan utviklet tjenesten seg?",
      metrics.length
        ? compare(metrics) + tip(esc(fields[0][1][5]))
        : tip(
            "Ingen tilknyttede tjenestemål. Utgiftene alene sier ikke noe om kvaliteten.",
          ),
    ) +
    drill(
      "Hva kan forklare endringen?",
      compare([...context.slice(0, 2), resident]) +
        tip(
          unit
            ? "Kostnad per enhet er utgiftene delt på " +
                (g === "253" ? "oppholdsdøgn." : "brukere.") +
                " Flere enheter ved samme kostnad gir lavere enhetskostnad. Behov og tjenesteinnhold kan variere."
            : "Se om kostnadene per innbygger endret seg i samme retning som totalen. Befolkningssammensetning og endrede oppgaver kan påvirke kostnadene.",
        ) +
        menu(
          link(
            "#sjekk/21/" + (g === "254" ? "home" : "day") + "/2025/" + k,
            "Undersøk omsorgstall · 2025",
          ),
          lab("kommune/" + k, "Effektivitet i institusjon · 2025"),
        ),
    ) +
    drill("Sammenlign kommuner", comparison) +
    drill(
      "År for år og kilder",
      menu(downloads(), link(route(k, g, "2015/2025"), "Vis alle år")) +
        table(
          ["Måltall", ...years],
          list.map((s) => [
            s.url ? link(s.url, s.title) : esc(s.title),
            ...s.values.map(s.format),
          ]),
        ) +
        tip(
          "KOSTRA · KPI-justert til 2025-kroner. Klikk på et måltall for å åpne kilden. Strek betyr manglende tall eller at endring ikke kan beregnes. pp. betyr prosentpoeng.",
        ) +
        menu(
          link(
            "https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/HISTORIKK.md",
            "Metode og kilder",
          ),
          old("kommuner/" + k + "/" + period, "Regnskap, KS og innleie"),
        ),
    ) +
    drill(
      "Alle indikatorer og datakilder",
      menu(
        link(
          "#historikk/ssb/" + k + "/" + (fields[0]?.[0] || "") + "/" + period,
          "KOSTRA",
        ),
        link("#historikk/kpr/" + k + "/Tj_15/" + period, "Kommunal omsorg"),
        link("#historikk/npr", "Sykehus"),
        link("#historikk/dbh", "Høyere utdanning"),
        link("#historikk/st", "Stortinget"),
        link("#historikk/sf", "Statsforvalteren"),
      ),
    ) +
    drill(
      "Alle tjenesteområder",
      `<div class="pf-grid">${groups.map((id) => `<a href="${route(k, id)}">${esc(areaNames[id])}<b>${money(expense(k, b, id))}</b></a>`).join("")}</div>` +
        tip(
          "Brutto driftsutgifter i " +
            b +
            " i 2025-kroner. Områdene kan overlappe.",
        ),
    );
  host.className = "profile";
  host.innerHTML =
    filters +
    panel(
      esc(names[k]) + " · " + esc(areaNames[g]),
      warnings +
        `<p>${summary || "Ingen sammenlignbar endring for de valgte årene."}</p>${quality ? tip(quality) : ""}${interpretation}${!main.length ? tip("Ingen tilknyttede tjenestemål for dette området.") : ""}
<div class="line"><small>Indeks · ${a} = 100 · 2025-kroner</small>${period !== "2015/2025" ? link(route(k, g, "2015/2025"), "Vis alle år") : ""}</div><div id="pfChart"></div><div class="pfKeys">${series.map((s, i) => `<button data-line="${i}" style="--key:${s.color}" aria-pressed="${s.on}" ${s.index.some((v, i) => i > 0 && v != null) ? "" : "disabled"}>${esc(s.title)}</button>`).join("")}</div>` +
        tip(benchmark),
    ) +
    details;
  const chart = $("pfChart");
  const paint = () => drawProfile(chart, years, series);
  paint();
  host.querySelectorAll("[data-line]").forEach(
    (el) =>
      (el.onclick = () => {
        const s = series[el.dataset.line];
        s.on = !s.on;
        el.setAttribute("aria-pressed", s.on);
        paint();
      }),
  );
  host
    .querySelectorAll("[data-save]")
    .forEach((el) => (el.onclick = () => save(el.dataset.save)));
  $("pfTown").onchange = $("pfArea").onchange = () =>
    (location.hash = route($("pfTown").value, $("pfArea").value));
  $("pfPeriod").onchange = () => {
    $("pfCustom").hidden = $("pfPeriod").value !== "custom";
    if ($("pfCustom").hidden) location.hash = route(k, g, $("pfPeriod").value);
  };
  $("pfApply").onclick = () => {
    const x = $("pf0").value,
      y = $("pf1").value;
    if (x >= y) {
      $("pfCustom").querySelector("span").textContent =
        "Velg et senere sluttår.";
      return;
    }
    location.hash = route(k, g, x + "/" + y);
  };
}
