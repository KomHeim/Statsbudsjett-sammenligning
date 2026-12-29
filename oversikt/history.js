"use strict";
window.historyParts = Object.create(null);
const historyCache = new Map();
function historyLink(k) {
  const match = entries(serviceCatalog).find(([, v]) => v.entities.includes(k));
  return match
    ? link("#historikk/" + match[0] + "/" + k, "Tjenester over tid")
    : "";
}
async function historyLoad(source) {
  const { parts, version } = serviceCatalog[source];
  const chunks = await Promise.all(
    parts.map(
      (part) =>
        new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "historikk/" + part + ".js?v=" + version;
          script.onload = () => {
            const key = version + "-" + part,
              chunk = historyParts[key];
            delete historyParts[key];
            script.remove();
            if (chunk) resolve(chunk);
            else reject(Error("Version mismatch"));
          };
          script.onerror = reject;
          document.head.append(script);
        }),
    ),
  );
  const bytes = Uint8Array.from(atob(chunks.join("")), (x) => x.charCodeAt(0));
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
function historyBars(label, years, values, format, color) {
  const max = Math.max(...values.filter(Number.isFinite).map(Math.abs), 1e-9);
  return `<figure class="annual" style="--series:var(--${color})"><figcaption>${esc(label)}</figcaption>${years
    .map((y, i) => {
      const v = values[i],
        w = Number.isFinite(v) ? (100 * Math.abs(v)) / max : 0;
      return `<div><span>${y}</span><div>${Number.isFinite(v) ? `<i style="width:${w}%"></i>` : ""}</div><b>${format(v)}</b></div>`;
    })
    .join("")}</figure>`;
}
async function bindHistory() {
  const host = $("history");
  if (!host) return;
  let [, source, k, id, a, b] = location.hash.slice(1).split("/");
  if (!source || source === "kommune")
    return bindTownProfile(host, k, id, a, b);
  if (!Object.hasOwn(serviceCatalog, source)) source = "kpr";
  const meta = serviceCatalog[source];
  if (!historyCache.has(source)) historyCache.set(source, historyLoad(source));
  let dataset;
  try {
    dataset = await historyCache.get(source);
  } catch {
    historyCache.delete(source);
    host.innerHTML = tip("Kunne ikke lese årsfilene. Last inn siden på nytt.");
    return;
  }
  if (host !== $("history")) return;
  const { fields, rows, names, costs } = dataset;
  if (!Object.hasOwn(names, k))
    k = {
      kpr: "1506",
      ssb: "1506",
      npr: "9000",
      sf: "974764067",
      st: "972417807",
      dbh: "971555483",
    }[source];
  if (!Object.hasOwn(names, k)) k = Object.keys(names)[0];
  if (!Object.hasOwn(fields, id)) id = meta.preferred;
  const [label, unit, url, group, budget, note, boundaries = []] = fields[id],
    all = Array.from({ length: +meta.last - meta.first + 1 }, (_, i) =>
      String(+meta.first + i),
    ),
    options = all.map((y) => [y, y]);
  if (!all.includes(a)) a = all[0];
  if (!all.includes(b)) b = all.at(-1);
  if (a > b) [a, b] = [b, a];
  const years = all.filter((y) => y >= a && y <= b);
  const town = meta.scope === "Kommune",
    org = meta.scope === "Virksomhet",
    financial = D.entities[k]?.years;
  const val = (y) => rows[k]?.[y]?.[id] ?? null;
  const cost = (y) =>
    org
      ? financial?.[y]?.complete
        ? financial[y].real
        : null
      : (costs?.[k]?.[y]?.[group] ?? null);
  const comparable = (x, y) => !boundaries.some((t) => x < t && y >= t);
  const expense = (x, y) =>
    org && financial?.[x]?.basis !== financial?.[y]?.basis
      ? null
      : change(cost(x), cost(y));
  function difference(x, y) {
    if (val(x) == null || val(y) == null || !comparable(x, y)) return "–";
    if (unit === "%")
      return (val(y) > val(x) ? "+" : "") + fmt(val(y) - val(x), 2) + " pp.";
    return delta(change(val(x), val(y)));
  }
  const src = (y) =>
    source === "sf" ? url.replace(/year=\d+$/, "year=" + y) : url;
  const annual = years.map((y) => ({
    kilde: meta.title,
    enhet: names[k],
    kode: k,
    måltall: label,
    måleenhet: unit,
    år: y,
    verdi: val(y),
    kostnadsområde: budget ?? null,
    drift_2025_kr: cost(y),
    kildelenke: src(y),
    merknad: [meta.note, note].filter(Boolean).join(" "),
  }));
  exportData = annual;
  const measured = years.filter((y) => val(y) != null);
  const heading = esc(names[k]) + " · " + esc(label);
  const chart = historyBars(
    "Tjeneste · " + unit,
    years,
    years.map(val),
    (v) => fmt(v, 2),
    "teal",
  );
  const scope = org
    ? "Driftsutgifter for hele virksomheten"
    : town
      ? "Brutto driftsutgifter for " + budget.toLowerCase()
      : "";
  const summary = `<div class="annualSummary"><span>År med måling <b>${measured.length} av ${years.length}</b></span>${a === b ? "" : `<span>Tjeneste ${a}–${b} <b>${difference(a, b)}</b></span>${group ? `<span>Realvekst i drift <b>${delta(expense(a, b))}</b></span>` : ""}`}</div>`;
  const heads = [
    "År",
    esc(unit),
    "Endring fra året før",
    ...(group ? ["Drift i 2025-kr", "Realvekst fra året før"] : []),
  ];
  const output = years.map((y) => [
    link(src(y), y + " ↗"),
    fmt(val(y), 2),
    difference(y - 1, y),
    ...(group ? [prettyKr(cost(y)), delta(expense(y - 1, y))] : []),
  ]);
  const path = (...items) => "#historikk/" + items.join("/");
  const controls = menu(
    select(
      "hSource",
      entries(serviceCatalog).map(([key, m]) => [key, m.title]),
      source,
      "Datakilde",
    ),
    select(
      "hEntity",
      entries(names).sort((a, b) => a[1].localeCompare(b[1], "nb")),
      k,
      meta.scope,
    ),
    select(
      "hField",
      entries(fields).map(([key, [text]]) => [key, text]),
      id,
      "Måltall",
    ),
    select("hFrom", options, a, "Fra"),
    select("hTo", options, b, "Til"),
    '<button id="hAll">Vis alle år</button>',
  );
  host.innerHTML =
    controls +
    panel(
      heading,
      summary +
        (measured.length !== years.length
          ? tip(
              "Strek betyr at tall mangler, er skjermet eller gjelder en annen kommuneinndeling. Endringen krever tall for begge valgte år. Velg et kortere intervall for å sammenligne.",
            )
          : "") +
        (!comparable(a, b)
          ? tip(
              "Definisjonen ble endret i " +
                boundaries.join(", ") +
                ". Vi beregner ikke endring på tvers av bruddet.",
            )
          : "") +
        (group
          ? `<div class="duo">${chart}${historyBars(budget + " · 2025-kr", years, years.map(cost), money, "blue")}</div>` +
            tip(
              esc(scope) +
                ". Søylene har hver sin skala. Utgiftene dekker flere oppgaver og kan ikke tilskrives dette måltallet alene.",
            )
          : chart) +
        tip(esc([meta.note, note].filter(Boolean).join(" "))) +
        menu(
          link(src(b), meta.title + " ↗"),
          town ? municipal(k) : org ? agency(k) : "",
          town
            ? link(
                path(source === "ssb" ? "kpr" : "ssb", k),
                source === "ssb"
                  ? "Brukere i KPR"
                  : "Andre kommunale tjenester",
              )
            : "",
        ),
    ) +
    panel(
      "Årstall og kilder",
      table(heads, output) +
        tip(
          "Trykk på årstallet for å åpne kilden. Prosentandeler endres i prosentpoeng (pp.). Andre endringer vises i prosent. Årsendringen bruker foregående kalenderår også når det ligger utenfor utvalget.",
        ) +
        menu(
          link("historikk/sources.json", "Uttrekk og kontrollsummer"),
          link(
            "https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/HISTORIKK.md",
            "Metode og datadekning",
          ),
        ),
      menu(downloads()),
    );
  $("hSource").onchange = () => {
    const s = $("hSource").value;
    location.hash = path(
      s,
      town && serviceCatalog[s].scope === "Kommune" ? k : "",
    );
  };
  for (const control of ["hEntity", "hField", "hFrom", "hTo"]) {
    $(control).onchange = () => {
      location.hash = path(
        source,
        $("hEntity").value,
        $("hField").value,
        $("hFrom").value,
        $("hTo").value,
      );
    };
  }
  $("hAll").onclick = () =>
    (location.hash = path(source, k, id, meta.first, meta.last));
  host
    .querySelectorAll("[data-save]")
    .forEach((el) => (el.onclick = () => save(el.dataset.save)));
}
function historyShell() {
  const [, source, code] = location.hash.split("/");
  if (!source || source === "kommune")
    return '<div id="history" role="region" aria-label="Tjenester over tid"><p role="status">Laster kommuneprofil …</p></div>';
  return (
    (["ssb", "kpr"].includes(source)
      ? menu(
          link(
            window.townLink(/^[0-9]{4}$/.test(code) ? code : "1506"),
            "Til kommuneprofilen",
          ),
        )
      : "") +
    hero(
      "Tjenester over tid",
      "Velg område og måltall for å sammenligne utviklingen år for år. Del utvalget ved å kopiere adressen.",
      "Tjenester og kostnader · seks kilder",
    ) +
    '<div id="history" role="region" aria-label="Årsserier"><p role="status">Laster årsserier …</p></div>'
  );
}
