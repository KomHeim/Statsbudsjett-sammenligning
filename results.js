"use strict";
const agencyResults = (() => {
  const kinds = {
    time: "Tid",
    quality: "Kvalitet og måloppnåelse",
    error: "Feil",
    backlog: "Kø og fristbrudd",
    volume: "Aktivitet",
    productivity: "Produktivitet",
    intensity: "Ressursbruk per enhet",
    adverse: "Uønsket utfall",
    context: "Bakgrunn",
  };
  const direction = {
    time: -1,
    quality: 1,
    error: -1,
    backlog: -1,
    volume: 1,
    productivity: 1,
    intensity: -1,
    adverse: -1,
  };
  const cash = (d, y, b) =>
    d.costs[y] == null ? null : (d.costs[y] * cpi(b)) / cpi(y);
  const step = (value, threshold) =>
    Math.abs(value) <= threshold + 1e-9 ? 0 : Math.sign(value);
  function signal(m, a, b) {
    const x = m.values[a],
      z = m.values[b];
    if (!direction[m.kind] || !Number.isFinite(x) || !Number.isFinite(z))
      return null;
    const diff =
      m.unit === "%"
        ? step(z - x, 0.5)
        : x === 0
          ? Math.sign(z)
          : step(change(x, z), 2);
    return diff * direction[m.kind] || 0;
  }
  function assess(d, series, a, b) {
    const x = cash(d, a, b),
      z = cash(d, b, b),
      comparable =
        x > 0 &&
        z > 0 &&
        series[a] != null &&
        series[b] != null &&
        series[a].net === series[b].net;
    const growth = comparable ? change(x, z) : null;
    const rows = d.metrics.map((m) => ({ ...m, v: signal(m, a, b) }));
    const measured = rows.filter((m) => m.v != null);
    const sum = measured.reduce((n, m) => n + m.v, 0);
    const good = measured.filter((m) => m.v === 1).length,
      bad = good - sum;
    const movement = measured.length ? step(sum / measured.length, 0.25) : null;
    const impact = comparable ? -step(growth, 2) : null;
    const grade =
      movement == null || impact == null ? null : 3 + movement + impact;
    const reason = !comparable
      ? !series[a] || !series[b] || !x || !z
        ? "Drift mangler i ett eller begge år"
        : "Ulikt regnskapsgrunnlag"
      : !measured.length
        ? "Mangler sammenlignbare resultatmål"
        : "";
    return {
      x,
      z,
      growth,
      rows,
      measured,
      grade,
      good,
      bad,
      movement,
      impact,
      reason,
    };
  }
  let data,
    staff,
    keys,
    table,
    id = "889640782",
    a = 2024,
    b = 2025,
    allYears = false,
    filter = "",
    view = "all",
    sort = "name",
    focus = 0;
  const routeFor = (k, lo = a, hi = b) =>
    "#resultater/" + k + "/" + lo + "/" + hi;
  const get = (k, lo = a, hi = b) => assess(data[k], staff[k].series, lo, hi);
  const group = (v) =>
    v == null ? "none" : v > 0 ? "good" : v < 0 ? "bad" : "even";
  const value = (x, u = "") =>
    x == null
      ? "–"
      : fmt(
          x,
          Number.isInteger(x)
            ? 0
            : Math.abs(x * 10 - Math.round(x * 10)) < 1e-6
              ? 1
              : 2,
        ) + (u ? " " + u : "");
  const stamp = (g) =>
    g == null
      ? '<span class="rsTag none">Ikke vurdert</span>'
      : `<span class="rsTag ${group(g - 3)}">${g} / 5</span>`;
  const actual = (x) => (x == null ? "–" : kr(x) + " kr");
  const amount = (m, y) => value(m.values[y], m.unit);
  function difference(m) {
    const x = m.values[a],
      z = m.values[b];
    if (x == null || z == null) return "–";
    const n = +(z - x).toFixed(2);
    return plus(n) + value(n, m.unit === "%" ? "pp" : m.unit);
  }
  const priority = (v) =>
    v == null ? "Ukjent" : v > 0 ? "Bedre" : v < 0 ? "Svakere" : "Omtrent likt";
  const mark = (m) =>
    m.kind === "context"
      ? "Bakgrunn"
      : m.v == null
        ? "Mangler år"
        : m.kind === "volume"
          ? ["Mindre", "Stabilt", "Mer"][m.v + 1]
          : m.kind === "time"
            ? ["Tregere", "Omtrent likt", "Raskere"][m.v + 1]
            : priority(m.v);
  const tag = (m) => `<span class="rsTag ${group(m.v)}">${mark(m)}</span>`;
  const select = (key, label, opts, current) =>
    `<label>${label}<select id="${key}">${opts.map(([k, l]) => opt(k, l, String(k) === String(current))).join("")}</select></label>`;
  function scoreDetail(r) {
    if (r.grade == null) return r.reason;
    const result = ["Svakere", "Blandet eller stabilt", "Bedre"][
      r.movement + 1
    ];
    const cost = ["høyere", "omtrent lik", "lavere"][r.impact + 1];
    if (r.measured.every((m) => m.kind === "volume"))
      return (
        [
          "Lavere aktivitet",
          "Blandet eller stabil aktivitet",
          "Høyere aktivitet",
        ][r.movement + 1] +
        " · " +
        cost +
        " realkostnad"
      );
    return `${result} resultat på utvalgte mål · ${cost} realkostnad`;
  }
  function latest(k) {
    for (let end = 2025; end >= 2017; end--)
      for (let start = end - 1; start >= 2016; start--)
        if (get(k, start, end).grade != null) return [start, end];
  }
  function plot(series, label, format, cls = "") {
    const max = Math.max(0, ...series.map((v) => v ?? 0));
    return `<div class="svPlot ${cls}"><div><b>${label}</b></div>${series.map((v, i) => `<div class="svBar"><small>${a + i}</small><span><i style="width:${v > 0 ? (100 * v) / max : 0}%"></i></span><b>${format(v)}</b></div>`).join("")}</div>`;
  }
  const methodology = `<details id="rsMethod"><summary>Hvordan beregnes karakteren?</summary>
    <p>Karakteren viser utvikling fra startår til sluttår på utvalgte mål. Den er en egen beregning. Den sier ikke hvilken etat som er best, eller om et tiltak virker.</p>
    <ol><li>Start med 3 poeng. Hvert sammenlignbart mål får +1, 0 eller −1. Kortere tid, færre fristbrudd, mindre kø, lavere ressursbruk per enhet, færre uønskede utfall, lavere feilandel, bedre kvalitet og høyere aktivitet trekker opp. Nye saker og andre bakgrunnstall teller ikke.</li>
    <li>Endringer på høyst 2 % teller som stabile. For andeler brukes 0,5 prosentpoeng. Vekst fra null teller i målets retning. Alle mål teller likt. Et snitt over 0,25 gir ett ekstra poeng, under −0,25 trekker ett poeng. Ellers er bidraget null.</li>
    <li>Reell drift ned mer enn 2 % gir ett ekstra poeng. Opp mer enn 2 % trekker ett poeng. Ellers er bidraget null. Det kreves positiv drift på samme regnskapsgrunnlag og minst ett sammenlignbart mål.</li></ol>
    <p>Tersklene er skjønnsmessige. Ett smalt mål kan gi stor uttelling. Mer aktivitet kan skyldes økt behov, og sier i seg selv lite om kvalitet. Se på sakstyper, prioriteringer og endringer i ansvar før du tolker karakteren.</p>
    <p>Kontantregnskap bruker poster merket «Utgifter til drift» og konto 400–469 og 500–799. Periodisert regnskap (SRS) bruker 400–799. For Statens pensjonskasse brukes bare kapittel 2470. Utgiftene gjelder ellers hele virksomheten og er omregnet med KPI. Overføringer på egne overføringsposter er utelatt. Kostnaden kan ikke fordeles på enkelttjenester her.</p>
    <p><a href="https://statsregnskapet.dfo.no/om-statsregnskapet" target="_blank" rel="noopener">Statsregnskapet · DFØ ↗</a> · pp betyr prosentpoeng. «–» betyr manglende tall. Oppgavene er korte sammendrag, ikke uttømmende mandater.</p></details>`;
  function compare() {
    const results = keys.map((k) => ({ k, ...get(k) }));
    const rated = results.filter((r) => r.grade != null).length;
    const comparable = results.filter((r) => r.growth != null).length;
    const rows = results.filter((r) => {
      const d = data[r.k];
      if (
        ![r.k, d.name, d.task, ...d.metrics.map((m) => m.name)]
          .join(" ")
          .toLowerCase()
          .includes(filter.toLowerCase().trim())
      )
        return false;
      if (view === "volume")
        return r.grade != null && r.measured.every((m) => m.kind === "volume");
      if (view === "broad")
        return r.grade != null && r.measured.some((m) => m.kind !== "volume");
      if (view === "multi") return r.grade != null && r.measured.length > 1;
      if (view === "rated") return r.grade != null;
      if (view === "none") return r.grade == null;
      if (view === "slower")
        return r.measured.some((m) => m.kind === "time" && m.v < 0);
      if (view === "costly")
        return r.growth > 2 && r.movement <= 0 && r.movement != null;
      if (view === "faster")
        return r.measured.some((m) => m.kind === "time" && m.v > 0);
      if (view === "active") return r.z != null;
      return true;
    });
    if (sort !== "name")
      rows.sort((r, t) => {
        const field = sort === "low" ? "grade" : sort;
        return r[field] == null
          ? t[field] == null
            ? 0
            : 1
          : t[field] == null
            ? -1
            : (sort === "low" ? 1 : -1) * (t[field] - r[field]);
      });
    $("rsCount").textContent =
      `${rated} av ${keys.length} virksomheter kan vurderes i ${a}–${b}. Drift kan sammenlignes for ${comparable}. Oversikten inkluderer historiske virksomheter. Viser ${rows.length} treff.`;
    $("rsRows").innerHTML = rows.length
      ? table(
          [
            "Virksomhet",
            "Karakter",
            "Drift " + b,
            "Reell vekst",
            "Mål",
            "Gunstig / ugunstig",
            "Grunnlag",
          ],
          rows.map((r) => [
            `<a href="${routeFor(r.k)}">${esc(data[r.k].name)}</a>`,
            stamp(r.grade),
            actual(r.z),
            pct(r.growth),
            r.measured.length,
            r.measured.length ? `↑ ${r.good} · ↓ ${r.bad}` : "–",
            r.reason ||
              [...new Set(r.measured.map((m) => kinds[m.kind]))].join(", "),
          ]),
          "Virksomhetenes kostnader og resultater",
        )
      : "<p>Ingen treff. Prøv et annet søk eller utvalg.</p>";
  }
  function preview(k, lo, hi) {
    if (!data?.[k]) return "";
    return `<a class="rsPreview" href="${routeFor(k, lo, hi)}">${stamp(get(k, lo, hi).grade)} Kjerneoppgaver og resultater →</a>`;
  }
  function render() {
    const d = data[id],
      r = get(id),
      last = r.grade == null ? latest(id) : null;
    const yr = years.filter((y) => a <= y && y <= b);
    const columns = allYears ? yr : [a, b];
    const m = d.metrics[focus] || d.metrics[0];
    const total = r.measured.length;
    const net = staff[id].series[b]?.net;
    const sourceLinks = [
      ...new Set([...d.metrics.map((m) => m.src), ...(d.links || [])]),
    ];
    const orgName = esc(d.name);
    const sources = sourceLinks
      .map((u, i) =>
        link(u, `[${i + 1}] ${new URL(u).hostname.replace(/^www\./, "")}`),
      )
      .join(" ");
    const changes = r.measured.filter((row) => row.kind === "time");
    const phrase = changes.length
      ? `${changes.filter((m) => m.v === 1).length} raskere · ${changes.filter((m) => m.v === -1).length} tregere · ${changes.filter((m) => m.v === 0).length} stabile`
      : "Ingen tidsmål for begge år";
    const costName =
      net == null ? "Drift" : net ? "Drift · SRS" : "Drift · kontant";
    $("agency").innerHTML =
      `<div class="line intro"><h1>Hva får vi for pengene?</h1><button id="rsJump">Sammenlign alle ${keys.length} ↓</button></div>
    <div class="rsControls">${select(
      "rsOrg",
      "Virksomhet",
      keys.map((k) => [k, data[k].name]),
      id,
    )}
    <label>Fra<select id="rsA">${yrs(2016, b - 1, a)}</select></label><label>Til<select id="rsB">${yrs(a + 1, 2025, b)}</select></label></div>
    <div class="rsQuick">${["889640782", "974761076", "974761335", "971032081", "915429785"].map((k, i) => `<a href="${routeFor(k)}">${["NAV", "Skatteetaten", "Forbrukertilsynet", "Vegvesenet", "Politiet"][i]}</a>`).join("")}</div>
    <section class="box"><div class="rsHero"><div><small>Kjerneoppgaver · ${id} · ${a}–${b}</small><h2>${orgName}</h2><p>${esc(d.task)}.</p><a href="#bemanning/${id}/${a}/${b}">Åpne lønn og bemanning →</a></div>
    <div class="rsRating ${group(r.grade == null ? null : r.grade - 3)}"><small>Utvikling mot kostnad</small><b>${r.grade == null ? "Ikke vurdert" : r.grade + " / 5"}</b><span>${scoreDetail(r)}</span>${last ? `<a href="${routeFor(id, ...last)}">Vis ${last.join("–")} →</a>` : ""}</div></div>
    <div class="rsFacts">
    <div><small>${costName} · ${b}-kroner</small><b>${pct(r.growth)}</b><small>${actual(r.x)} → ${actual(r.z)}</small></div>
    <div><small>Resultatmål med tall i begge år</small><b>${total} mål</b><small>${total ? `${r.good} gunstige · ${r.bad} ugunstige · ${total - r.good - r.bad} stabile` : "Ingen poeng uten sammenlignbare mål"}</small></div>
    <div><small>Går det raskere?</small><b>${changes.length} tidsmål</b><small>${phrase}</small></div></div>
    ${!total && d.missing && d.metrics.length ? '<p class="rsFlag">Forslag til resultatmål for perioden · ' + esc(d.missing) + "</p>" : ""}
    ${total === 1 ? '<p class="rsFlag">Bare ett mål ligger til grunn. Vurderingen gjelder en begrenset del av oppgavene.</p>' : ""}
    ${total && r.measured.every((m) => m.kind === "volume") ? '<p class="rsFlag">Her måles bare aktivitet. Flere leveranser er ikke nødvendigvis bedre tjenester.</p>' : ""}
    ${r.grade != null ? `<p class="hint">3 utgangspunkt ${r.movement < 0 ? "−" : "+"} ${Math.abs(r.movement)} for resultater ${r.impact < 0 ? "−" : "+"} ${Math.abs(r.impact)} for kostnad = ${r.grade} av 5. Gjelder utvalgte mål, ikke samlet kvalitet.</p>` : ""}
    ${methodology}</section>
    <section class="box"><div class="line"><h2>Resultater og drift</h2>${yr.length > 2 ? `<button id="rsExpand" aria-expanded="${allYears}">${allYears ? "Vis start- og sluttår" : "Vis alle år"}</button>` : ""}</div>
    ${
      m
        ? select(
            "rsMetric",
            "Velg målepunkt",
            d.metrics.map((m, j) => [j, m.name]),
            focus,
          )
        : ""
    }
    <div class="rsPlots">${plot(
      yr.map((y) => cash(d, y, b)),
      "Drift i " + b + "-kroner",
      actual,
    )}${
      m
        ? plot(
            yr.map((y) => m.values[y]),
            esc(m.name),
            (x) => value(x, m.unit),
            "svValue",
          )
        : `<div class="svPlot"><b>Hva mangler?</b><p>Ingen verifisert resultatserie i oversikten.</p><small>Forslag til målepunkt</small><p>${esc(d.missing)}</p></div>`
    }</div>
    ${m?.kind === "volume" && r.growth != null && m.values[a] > 0 && m.values[b] != null ? `<p class="rsFlag">Endring i aktivitet per million driftskroner <b>${pct(change(m.values[a] / r.x, m.values[b] / r.z))}</b>. Hele virksomhetens drift inngår. Dette er ikke stykkpris for tjenesten.</p>` : ""}
    ${d.note ? `<p class="rsNote"><b>Bakgrunn fra rapporteringen i 2025</b> · ${esc(d.note)}</p>` : ""}
    ${table(
      ["Mål", ...columns, "Endring", "Vurdering"],
      [
        [
          "Drift · " + b + "-kr",
          ...columns.map((y) => actual(cash(d, y, b))),
          pct(r.growth),
          r.impact == null ? "–" : ["Høyere", "Stabil", "Lavere"][r.impact + 1],
        ],
        ...r.rows.map((row, i) => [
          `<button class="svLink" data-measure="${i}" aria-pressed="${i === focus}">${esc(row.name)}</button> ${link(row.src, "[" + (sourceLinks.indexOf(row.src) + 1) + "]")}<small>${kinds[row.kind]}</small>`,
          ...columns.map((y) => amount(row, y)),
          difference(row),
          tag(row),
        ]),
      ],
      "Drift og resultater for " + orgName,
    )}
    <p class="hint">Grafene har hver sin skala. pp betyr prosentpoeng. Manglende tall vises med «–». ${m ? "Velg en rad for å vise målet i grafen." : ""}</p>
    <div class="rsSources">${sources} ${link("https://statsregnskapet.dfo.no/", "DFØ · regnskap")}</div>
    ${localForm(d, r)}
    </section>
    <section class="box" id="rsCompare"><h2>Sammenlign alle virksomheter</h2><p class="hint" id="rsCount"></p><div class="rsFilters">
    <label>Søk<input id="rsFind" type="search" value="${esc(filter)}" placeholder="Navn, org.nr. eller oppgave"></label>
    ${select(
      "rsView",
      "Utvalg",
      [
        ["all", "Alle virksomheter"],
        ["active", "Med drift i " + b],
        ["rated", "Med karakter"],
        ["broad", "Med mål utover aktivitet"],
        ["volume", "Kun aktivitetsmål"],
        ["multi", "Minst to mål med karakter"],
        ["none", "Uten karakter"],
        ["costly", "Dyrere uten bedre resultat"],
        ["slower", "Minst ett tregere tidsmål"],
        ["faster", "Minst ett raskere tidsmål"],
      ],
      view,
    )}
    ${select(
      "rsSort",
      "Sorter etter",
      [
        ["name", "Navn"],
        ["grade", "Høyeste karakter"],
        ["low", "Laveste karakter"],
        ["growth", "Størst realvekst"],
        ["z", "Størst driftsutgift"],
      ],
      sort,
    )}</div><div id="rsRows"></div></section>`;
    compare();
  }
  function localForm(d, r) {
    if (r.growth == null) return "";
    return `<details><summary>Prøv med et eget resultatmål</summary>
      <p class="hint">En separat beregning for ${a}–${b}. Egne tall blir ikke publisert eller tatt med i oversikten. De fjernes når du bytter visning.</p>
      <form id="rsCustom"><label>Målepunkt<input name="title" required maxlength="110" value="${esc(d.missing || "")}" placeholder="Eksempelvis gjennomsnittlig svartid"></label>
      ${select(
        "rsType",
        "Hva er en forbedring?",
        [
          ["time", "Lavere tall"],
          ["quality", "Høyere tall"],
          ["error", "Lavere andel (%)"],
          ["share", "Høyere andel (%)"],
        ],
        "time",
      )}
      <label>${a}<input name="x" required type="number" step="any" min="0"></label>
      <label>${b}<input name="z" required type="number" step="any" min="0"></label>
      <button>Beregn</button></form><p id="rsTest" role="status"></p></details>`;
  }
  function init(orgs, makeTable, records) {
    data = records;
    staff = orgs;
    table = makeTable;
    keys = Object.keys(data).sort((i, j) =>
      data[i].name.localeCompare(data[j].name, "nb"),
    );
    $("agencyTab").onclick = () => (location.hash = routeFor(id));
    const root = $("agency");
    root.addEventListener("change", (e) => {
      const { id: key, value: v } = e.target;
      if (key === "rsA") location.hash = routeFor(id, +v, b);
      if (key === "rsB") location.hash = routeFor(id, a, +v);
      if (key === "rsOrg") location.hash = routeFor(v);
      if (key === "rsView") {
        view = v;
        compare();
      }
      if (key === "rsSort") {
        sort = v;
        compare();
      }
      if (key === "rsMetric") {
        focus = +v;
        render();
        $("rsMetric").focus({ preventScroll: true });
      }
    });
    root.addEventListener("click", (e) => {
      const t = e.target.closest("button");
      if (t?.id === "rsJump") $("rsCompare").scrollIntoView();
      if (t?.id === "rsExpand") {
        allYears = !allYears;
        render();
        $("rsExpand").focus({ preventScroll: true });
      }
      if (t?.dataset.measure != null) {
        focus = +t.dataset.measure;
        render();
        $("rsMetric").focus();
        $("rsMetric").scrollIntoView({ block: "center" });
      }
      if (e.target.closest("#rsRows a")?.hash === location.hash)
        window.scrollTo(0, 0);
    });
    root.addEventListener("input", (e) => {
      if (e.target.id === "rsFind") {
        filter = e.target.value;
        compare();
      }
      if (e.target.closest("#rsCustom")) $("rsTest").textContent = "";
    });
    root.addEventListener("submit", (e) => {
      if (e.target.id !== "rsCustom") return;
      e.preventDefault();
      const f = new FormData(e.target),
        x = +f.get("x"),
        z = +f.get("z"),
        kind = $("rsType").value,
        share = ["error", "share"].includes(kind);
      if (share && Math.max(x, z) > 100) {
        $("rsTest").textContent = "Andelen kan ikke overstige 100 %.";
        return;
      }
      const m = {
        kind: kind === "share" ? "quality" : kind,
        values: { [a]: x, [b]: z },
        unit: share ? "%" : "",
      };
      const r = assess({ ...data[id], metrics: [m] }, staff[id].series, a, b);
      $("rsTest").textContent =
        `Eget eksempel · ${f.get("title")} · ${r.grade} / 5. ${scoreDetail(r)}.`;
    });
  }
  function route(hash) {
    const [, k, start, end] = hash.split("/");
    if (keys.includes(k)) id = k;
    if (
      years.includes(+start) &&
      years.includes(+end) &&
      +start >= 2016 &&
      +end <= 2025 &&
      +start < +end
    ) {
      a = +start;
      b = +end;
    }
    focus = Math.max(
      0,
      data[id].metrics.findIndex((m) => signal(m, a, b) != null),
    );
    render();
  }
  return { route, init, preview, assess, signal };
})();
