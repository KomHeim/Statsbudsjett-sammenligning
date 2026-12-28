"use strict";
const verdicts = {
  all: "Flere mål, alle svakere",
  mixed: "Både bedre og svakere",
  single: "Ett mål, svakere",
  some: "Svakere og stabile",
  better: "Bedre, ingen svakere",
  stable: "Innenfor terskelen",
  missing: "Ingen sammenlignbare mål",
};
const labelsBySign = {
  better: "Bedre",
  worse: "Svakere",
  stable: "Stabilt",
  excluded: "Andre mål",
  missing: "Mangler årstall",
};
const reviewMethod = () =>
  link(
    "https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/VURDERING.md",
    "Slik er vurderingen gjort ↗",
  );
function resultBar(r) {
  const parts = ["better", "stable", "worse"].filter((s) => r[s]);
  return !r.n
    ? "–"
    : `<div class="segments" aria-hidden="true">${parts.map((s) => `<i class="${s}" style="flex:${r[s]}"></i>`).join("")}</div>` +
        parts
          .map(
            (s) =>
              r[s] +
              " " +
              { better: "bedre", stable: "stabile", worse: "svakere" }[s],
          )
          .join(" · ");
}
function verdict(k, mode = "normal") {
  const r = reviewData[k][mode];
  return `<span class="verdict">${verdicts[r.group]}</span>`;
}
function sourceBox(k) {
  const { links, sources } = reviewData[k];
  const rows = links
    .map(
      (t) =>
        `<article class="passage"><small>${t.summary ? "Kildesammendrag" : "Automatisk teksttreff"}</small><h3>${esc(t.topic)}</h3>${t.summary ? `<p>${esc(t.summary)}</p>` : t.extract ? `<blockquote>«${esc(t.extract)}»</blockquote>` : ""}${link(t.url, t.label + " ↗")}</article>`,
    )
    .join("");
  return panel(
    "Hva sier kildene?",
    (rows ||
      tip(
        sources.length
          ? "Ingen treff på de valgte uttrykkene. Se originaldokumentene for andre forklaringer."
          : "Ingen dokumenter i dette tekstutvalget. Kildene til måltallene er lenket i tabellen.",
      )) +
      (links.length
        ? tip(
            "Utsagnene kan gjelde ett tiltak eller et budsjettavvik. Teksttreff må leses i sammenheng. Beløp i kildene kan overlappe kostnadsfordelingen over.",
          )
        : "") +
      (sources.length
        ? `<details><summary>Undersøkte dokumenter (${sources.length})</summary>${sources.map(([url, sha]) => `<p>${link(url, url.split("/").at(-1).slice(0, 72) || url.split("/")[2])} <code>SHA-256 ${sha}</code></p>`).join("")}</details>`
        : ""),
    reviewMethod(),
  );
}
function resultsNote(k) {
  const { normal: n, strict: s } = reviewData[k];
  return `<div class="resultnote">${verdict(k)}${resultBar(n)}${tip("Med høyere terskel blir vurderingen «" + verdicts[s.group].toLowerCase() + "». " + n.missing + " mål mangler årstall. " + n.excluded + " andre mål holdes utenfor vurderingen.")}${link("#resultat/alle/alle/normal", "Sammenlign resultatmål →")}</div>`;
}
function reviewed(mode = "normal", growth = "opp") {
  return orgs
    .filter(
      ([k, e]) =>
        growth === "alle" ||
        (growth === "opp"
          ? e.growth > 0
          : growth === "ned"
            ? e.growth != null && e.growth <= 0
            : e.growth == null),
    )
    .map(([k, e]) => [k, e, reviewData[k][mode]]);
}
function preview() {
  const rows = reviewed().filter(([k, e, r]) => r.n),
    alerts = rows.filter(([, e, r]) => r.worse),
    count = (group) => alerts.filter(([, e, r]) => r.group === group).length;
  return (
    `<p class="lead"><strong>${alerts.length} av ${rows.length}</strong> med økt realdrift og målbare tjenester hadde minst ett svakere mål i 2025.</p>` +
    table(
      ["Resultatbilde", "Antall"],
      ["all", "single", "mixed", "some"].map((group) => [
        link("#resultat/opp/" + group + "/normal", verdicts[group]),
        count(group),
      ]),
    ) +
    tip(
      "En virksomhet kan ha både kortere ventetid og større kø. Følg lenkene for å se alle mål og kildene bak dem.",
    )
  );
}
function resultView(growth, group, mode) {
  const populations = {
    opp: "Økt realdrift",
    ned: "Uendret eller lavere drift",
    ukjent: "Mangler sammenlignbar drift",
    alle: "Alle virksomheter",
  };
  const groups = {
    alle: "Alle resultater",
    utslag: "Minst ett svakere mål",
    ...verdicts,
    source: "Med kildesammendrag",
    text: "Med automatiske treff",
  };
  if (!Object.hasOwn(populations, growth)) growth = "opp";
  if (!Object.hasOwn(groups, group)) group = "alle";
  if (mode !== "strict") mode = "normal";
  const rows = reviewed(mode, growth),
    eligible = rows.filter(([, e, r]) => r.n),
    alerts = eligible.filter(([, e, r]) => r.worse),
    by = (g) => rows.filter(([, e, r]) => r.group === g);
  const selected = rows.filter(
    ([k, e, r]) =>
      group === "alle" ||
      group === r.group ||
      (group === "utslag" && r.worse) ||
      (group === "source" && reviewData[k].links.some((l) => l.summary)) ||
      (group === "text" && reviewData[k].links.some((l) => !l.summary)),
  );
  const target = (g) => "#resultat/" + growth + "/" + g + "/" + mode;
  exportData = selected.map(([k, e, r]) => ({
    organisasjonsnummer: k,
    navn: e.name,
    realvekst_prosent: e.growth,
    vurdering: verdicts[r.group],
    bedre: r.better,
    stabile: r.stable,
    svakere: r.worse,
    terskel: mode,
    indikatorer: e.metrics.map((m, i) => ({
      ...m,
      status: labelsBySign[r.signs[i]],
    })),
    kilder: reviewData[k].links,
  }));
  return (
    hero(
      "Hvordan utviklet tjenestene seg?",
      "Velg en virksomhet for å se måltallene og hva kildene sier om utviklingen. Endringen i driftskostnader gjelder hele virksomheten.",
      "Resultat og kostnad · 2024–2025",
    ) +
    menu(
      link("#historikk","Tjenester over tid"),
      select("growth", entries(populations), growth, "Drift"),
      select(
        "threshold",
        [
          ["normal", "2 % eller 0,5 prosentpoeng"],
          ["strict", "5 % eller 1 prosentpoeng"],
        ],
        mode,
        "Terskel",
      ),
    ) +
    cards([
      [
        "Virksomheter i utvalget",
        rows.length,
        eligible.length + " med målinger",
        target("alle"),
      ],
      [
        "Minst ett svakere mål",
        alerts.length,
        "Av " + eligible.length + " målbare",
        target("utslag"),
      ],
      [
        "Både bedre og svakere",
        by("mixed").length,
        "Motstridende utvikling",
        target("mixed"),
      ],
      [
        "Flere mål, alle svakere",
        by("all").length,
        "Åpne målene",
        target("all"),
      ],
    ]) +
    tip(
      "Terskelen gjelder tjenester. Prosentmål måles i prosentpoeng. Mål innenfor grensen regnes som stabile. To mål kan beskrive samme tjeneste. Ingen sumkarakter beregnes. " +
        reviewMethod(),
    ) +
    menu(select("verdict", entries(groups), group, "Resultat"), downloads()) +
    panel(
      esc(groups[group]) + " · " + selected.length,
      table(
        ["Virksomhet", "Realvekst", "Vurdering", "Fordeling", "Kilder"],
        selected.map(([k, e, r]) => [
          agency(k),
          delta(e.growth),
          verdict(k, mode),
          resultBar(r),
          reviewData[k].links.some((l) => l.summary)
            ? "Kildesammendrag"
            : reviewData[k].links.length
              ? "Teksttreff"
              : reviewData[k].sources.length
                ? "Ingen treff"
                : "–",
        ]),
      ),
    )
  );
}
function bindResults() {
  if ($("growth"))
    $("growth").onchange =
      $("threshold").onchange =
      $("verdict").onchange =
        () =>
          (location.hash = [
            "resultat",
            $("growth").value,
            $("verdict").value,
            $("threshold").value,
          ].join("/"));
}
function explainDrivers(d) {
  const real = d.diff - d.inflation;
  const terms = entries(areas)
    .filter(([key]) => key !== "inflation")
    .sort(([a], [b]) => Math.abs(d[b]) - Math.abs(d[a]));
  const [key, label] = terms[0];
  return `<p class="resultnote">Etter prisjustering ${real > 0 ? "økte" : real < 0 ? "falt" : "endret"} driften ${!real ? "seg ikke" : "med " + money(Math.abs(real))}. Største enkeltbidrag i beregningen er <b>${label.toLowerCase()}</b> (${signedKr(d[key])}).${key === "residual" ? " Dette er en restkategori som krever nærmere undersøkelse." : ""}</p>`;
}
