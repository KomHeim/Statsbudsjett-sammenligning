"use strict";
const traceView = (() => {
  const tabs = {
    strom: "Pengestrømmer",
    kostnad: "Kostnadsdrivere",
    monster: "Statistiske avvik",
    leveranse: "Mål og resultater",
    kilder: "Dokumentsøk",
  };
  const jump = (p, t) => `<a href="#revisjon/${esc(p)}">${esc(t)}</a>`;
  const box = (t) => `<section class="box trBox">${t}</section>`;
  const hint = (t) => `<p class="hint">${t}</p>`;
  const nav = (t) => `<div class="avNav">${t}</div>`;
  const row = (heading, body, more = "") =>
    `<details class="trRow"><summary><span>${heading}</span><b>${more}</b></summary>${body}</details>`;
  const cash = (x) => (x == null ? "–" : kr(x) + " kr");
  const pp = (x) => plus(x) + fmt(x, 2) + " pp";
  const nums = (...pairs) =>
    `<div class="avStats">${pairs.map(([label, value, note]) => `<div><small>${label}</small><b>${value}</b><small>${note || ""}</small></div>`).join("")}</div>`;
  const pick = (id, title, choices, selected) =>
    `<label>${title}<select id="${id}">${Object.entries(choices)
      .map(([v, n]) => opt(v, n, v === selected))
      .join("")}</select></label>`;
  const dataTable = (labels, rows) =>
    `<div class="trTable"><table><thead><tr>${labels.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const exports =
    '<div class="avSave"><button id="trCsv">CSV ↓</button><button id="trJson">JSON ↓</button></div>';
  const find =
    '<label>Søk<input id="trQ" placeholder="Navn, organisasjonsnummer eller sak" type="search"></label>';
  const empty = hint(
    "Ingen treff i dette utvalget. Prøv en annen kilde, periode eller virksomhet.",
  );
  const registry = (k) =>
    /^\d{9}$/.test(k)
      ? link("https://virksomhet.brreg.no/nb/oppslag/enheter/" + k, k)
      : "Navnekobling mangler";
  const method = () =>
    hint(
      link(
        "https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/SPOR.md",
        "Metode, utvalg og kildekontroll",
      ),
    );
  let a,
    f,
    p,
    d,
    documents,
    save,
    items = [],
    take = 30,
    ready,
    update;
  const types = {
    ted: "TED · kontrakter",
    frame: "TED · rammeavtaler",
    grant: "Tilskudd.no · tildelinger",
    national: "Doffin · nasjonale resultater",
  };
  const memo = (org, title, request) => {
    const to = a.contacts[org]?.[1] || title;
    const note = `Til ${to}\n\nJeg ber om innsyn i eksisterende dokumenter knyttet til ${request}. Jeg ønsker elektronisk kopi. Dersom deler er unntatt offentlighet, ber jeg om innsyn i de øvrige delene og opplysning om hjemmel for eventuelle avslag.\n\nMed vennlig hilsen`;
    return `<details><summary>Lag innsynsforespørsel</summary><textarea rows="7" aria-label="Innsynsutkast">${esc(note)}</textarea>${hint("Kontroller mottaker og avgrensning. Ingen automatisk utsending.")}<button data-trdraft>Last ned utkast</button></details>`;
  };
  function links(k, tab) {
    const org = a.contacts[k]?.[0] || k;
    const town = Object.keys(a.towns).find((t) => a.contacts[t]?.[0] === org);
    const parts = [];
    if (a.entities[org] && tab !== "etat")
      parts.push(jump("etat/" + org, "Regnskap og årsverk"));
    if (town && tab !== "kommune")
      parts.push(jump("kommune/" + town, "Institusjonsomsorg"));
    if (tab !== "strom" && /^\d{9}$/.test(org))
      parts.push(jump("strom/" + org, "Pengestrømmer"));
    if (tab !== "kostnad" && (a.entities[org] || town))
      parts.push(jump("kostnad/" + (town || org), "Kostnadsdrivere"));
    if (tab !== "kilder" && a.entities[org])
      parts.push(jump("kilder/" + org, "Søk i dokumenter"));
    if (
      tab !== "leveranse" &&
      ["971032081", "974761076", "915429785", "889640782"].includes(org)
    )
      parts.push(jump("leveranse/" + org, "Mål og resultater"));
    return parts.length ? nav(parts.join("")) : "";
  }
  const label = (r, k) => (k === r.buyer ? r.source : r.name);
  const focus = (id, name, kind, year) =>
    jump(`strom/${id}/${kind}/${year}`, name);
  function graph(rows, k, kind, year) {
    if (!rows.length || kind === "national") return "";
    if (
      k &&
      rows.some((r) => r.buyer === k) &&
      rows.some((r) => r.recipient === k)
    ) {
      return (
        "<h3>Innkommende</h3>" +
        graph(
          rows.filter((r) => r.recipient === k),
          k,
          kind,
          year,
        ) +
        "<h3>Utgående</h3>" +
        graph(
          rows.filter((r) => r.buyer === k),
          k,
          kind,
          year,
        )
      );
    }
    const incoming =
      k &&
      rows.some((r) => r.recipient === k) &&
      !rows.some((r) => r.buyer === k);
    const groups = new Map();
    for (const r of rows) {
      if (r.forward || (k && !incoming && r.buyer !== k)) continue;
      const key = !k || incoming ? r.buyer : r.recipient;
      const b = groups.get(key) || {
        key,
        name: label(r, key),
        sum: 0,
        count: 0,
      };
      b.sum += r.value;
      b.count++;
      groups.set(key, b);
    }
    const sorted = [...groups.values()].sort((a, b) => b.sum - a.sum);
    if (!sorted.length)
      return hint(
        "Ingen beløp å vise etter at viderefordeling er holdt utenfor.",
      );
    const top = sorted.slice(0, 6),
      sum = top.reduce((s, v) => s + v.sum, 0);
    let prev = 0;
    const h = top.length * 54;
    const bars = top
      .map((b, i) => {
        const width = (42 * b.sum) / sum;
        const from = h / 2 - 21 + prev + width / 2;
        prev += width;
        const y = i * 54 + 27;
        return `<path d="M 0 ${from} C 64 ${from} 64 ${y} 125 ${y}" stroke="${["#047a70", "#4388a7", "#8366a7", "#40847f", "#4972a0", "#827094"][i]}" stroke-width="${width}" fill="none" />`;
      })
      .join("");
    const title = k ? esc(label(rows[0], k)) : types[kind];
    return `<div class="trGraph ${incoming || !k ? "inbound" : ""}"><b>${title}</b><svg viewBox="0 0 125 ${h}" preserveAspectRatio="none" aria-hidden="true">${bars}</svg><div>${top.map((b) => `<div>${focus(b.key, b.name, kind, year)}<strong>${cash(b.sum)}</strong></div>`).join("")}</div></div>${hint(`Viser ${top.length} av ${sorted.length} ${!k || incoming ? "avsendere" : "mottakere"} · tykkelse følger beløp i løpende kroner. Klikk på et navn for å følge forbindelsen. Viderefordeling er utelatt der den er merket.`)}`;
  }
  function source(r) {
    if (r.kind === "grant")
      return link(
        "https://tilskudd.lottstift.no/api/download/allocation-to-volunteers?year=" +
          r.date,
        "Excel · ark " + r.id.split("-")[1] + " · rad " + r.id.split("-")[2],
      );
    if (r.kind === "national")
      return link("https://www.doffin.no/notices/" + r.id, "Doffin " + r.id);
    return link(
      "https://ted.europa.eu/en/notice/-/detail/" + r.id,
      "TED " + r.id,
    );
  }
  function flowRow(r) {
    const g = r.kind === "grant",
      n = r.kind === "national",
      y = r.date.slice(0, 4);
    const end = n
      ? r.code.startsWith("CANCEL")
        ? "Avlyst eller uten kontrakt"
        : "Kontraktsinngåelse"
      : r.name;
    const detail = g
      ? `${esc(r.ministry)} → ${esc(r.scheme)} · ${esc(r.code)}${r.forward ? " · merket viderefordeling" : ""}`
      : n
        ? "Vinner og beløp er ikke hentet fra denne kilden."
        : `CPV ${esc(r.code || "ikke entydig")} · Prosedyre ${esc(r.procedure)}`;
    const warning = r.overlap
      ? "Samme mottaker og tiltaksnavn hos flere forvaltere. Undersøk om formål og perioder er forskjellige."
      : r.repeat
        ? `${r.repeat} treff på samme kode, kjøper, leverandør og år. Det kan være separate leveranser.`
        : "";
    const request = g
      ? `tilskudd ${r.code}, ${r.date}, «${r.title}» til ${r.name}. Jeg ber om tildelingsbrev, finansieringsplan og resultatrapport`
      : `${n ? "Doffin" : "TED"} ${r.id}, «${r.title}». Jeg ber om anskaffelsesprotokoll, eventuelle kontrakter, endringsavtaler og fakturaoversikt`;
    return row(
      `<small>${r.date} · ${esc(r.source)} → ${esc(end)}</small>${esc(r.title)}`,
      `<p>${detail}</p>${warning ? '<p class="avCaution">' + warning + "</p>" : ""}<p>${source(r)} · ${registry(r.buyer)} ${n ? "" : " → " + registry(r.recipient)} ${n ? "" : " · " + fmt(r.value, 2) + " kr"}</p>${nav(focus(r.buyer, r.source, r.kind, y) + (n ? "" : focus(r.recipient, r.name, r.kind, y)))}${links(r.buyer, "strom")}${memo(r.buyer, r.source, request)}`,
      n ? "Åpne" : cash(r.value),
    );
  }
  function flows(id, which, when) {
    try {
      id = decodeURIComponent(id || "");
    } catch {
      id = "";
    }
    const k = id && /^(?:\d{9}|g[a-z0-9æøå]+)$/.test(id) ? id : "";
    const pool = k
      ? f.rows.filter((r) => r.buyer === k || r.recipient === k)
      : f.rows;
    const kind = Object.hasOwn(types, which)
      ? which
      : Object.keys(types).find((t) => pool.some((r) => r.kind === t)) || "ted";
    const years = Object.fromEntries([
      ["alle", "Alle år"],
      ...Array.from(
        new Set(
          f.rows.filter((r) => r.kind === kind).map((r) => r.date.slice(0, 4)),
        ),
        (y) => [y, y],
      ),
    ]);
    const year = Object.hasOwn(years, when) ? when : "alle";
    const org = k && (pool[0] ? label(pool[0], k) : a.entities[k]?.name || k);
    const desc = {
      ted: "Kunngjort resultatverdi for én vinner i NOK. Flere kjøpere, gjentatte prosedyrer og uavklarte avtaleformer er utelatt.",
      frame:
        "Kunngjort verdi for rammeavtaler med én vinner. Faktiske avrop kan være langt lavere.",
      grant:
        "Tildelinger fra 1 mill. kr per rad til frivillige og ideelle organisasjoner. Forvalterens organisasjonsnummer er koblet etter navn. Én ordning kan finansieres av flere. Følg viderefordeling med varsomhet.",
      national:
        "Resultater i 2025 som Doffin ikke har merket som sendt til TED. Omfatter også avlysninger. Ingen beløp er tilordnet.",
    };
    const filters = {
      alle: "Alle treff",
      repeat: "Gjentatt CPV-kode",
      overlap: "Like tiltaksnavn",
      multi: "Flere avsendere",
      concentration: "Største andel ≥ 50 %",
    };
    if (kind !== "grant") delete filters.overlap;
    if (!["ted", "frame"].includes(kind)) delete filters.repeat;
    if (kind === "national") {
      delete filters.multi;
      delete filters.concentration;
    }
    update = () => {
      const q = $("trQ").value.toLowerCase().trim(),
        flag = $("trFlag").value;
      const all = pool.filter(
        (r) => r.kind === kind && (year === "alle" || r.date.startsWith(year)),
      );
      const counts = new Map();
      for (const r of f.rows)
        if (
          r.kind === kind &&
          r.recipient &&
          !r.forward &&
          (year === "alle" || r.date.startsWith(year))
        ) {
          if (!counts.has(r.recipient)) counts.set(r.recipient, new Set());
          counts.get(r.recipient).add(r.buyer);
        }
      const stats = (r) =>
        f.stats[[kind, r.date.slice(0, 4), r.buyer].join("/")];
      items = all.filter(
        (r) =>
          (flag === "alle" ||
            (flag === "multi" && counts.get(r.recipient)?.size > 1) ||
            (flag === "concentration" &&
              !r.forward &&
              stats(r)?.[0] >= 5 &&
              stats(r)[5] >= 50) ||
            (["repeat", "overlap"].includes(flag) && r[flag])) &&
          Object.values(r).join(" ").toLowerCase().includes(q),
      );
      const summary = [
        ...new Set(
          items
            .filter((r) => !r.forward && (!k || r.buyer === k))
            .map((r) => [kind, r.date.slice(0, 4), r.buyer].join("/")),
        ),
      ]
        .filter((v) => f.stats[v]?.[0] >= 5)
        .sort((a, b) => f.stats[b][3] - f.stats[a][3]);
      const table = summary.map((v) => {
        const [m, y, b] = v.split("/"),
          [n, count, total, hhi, top, part] = f.stats[v];
        const s = all.find(
          (r) => r.buyer === b && r.recipient === top && r.date.startsWith(y),
        );
        return [
          focus(b, s.source, m, y),
          y,
          n,
          count,
          focus(top, s.name, m, y),
          fmt(part) + " %",
          fmt(hhi, 0),
        ];
      });
      $("trList").innerHTML =
        nums(
          ["Treff", items.length, types[kind]],
          ["Avsendere", new Set(items.map((r) => r.buyer)).size, "i utvalget"],
          [
            "Mottakere",
            kind === "national"
              ? "–"
              : new Set(items.map((r) => r.recipient)).size,
            "entydig organisasjonsnummer",
          ],
        ) +
        graph(items, k, kind, year) +
        (table.length
          ? `<details><summary>Konsentrasjon · ${table.length} avsenderår</summary>${hint("Hele kildeutvalget per avsender og år ved minst fem rader, før tekstfilter. HHI 10 000 betyr én mottaker. Begrenset dekning kan gi høy andel.")}${dataTable(["Avsender", "År", "Treff", "Mottakere", "Største mottaker", "Andel", "HHI"], table)}</details>`
          : "") +
        list(flowRow);
    };
    return box(
      `<div class="line"><h2>${k ? esc(org) : "Hvem mottar pengene?"}</h2>${exports}</div>${k ? nav(jump("strom/alle/" + kind + "/" + year, "Vis alle virksomheter")) + links(k, "strom") : nav(jump("strom/921221967", "Molde") + jump("strom/889640782", "NAV") + jump("strom/971032081", "Statens vegvesen") + jump("strom/864139442/grant", "Norges Røde Kors"))}<div class="trFilters">${find}${pick("trKind", "Kilde", Object.fromEntries(Object.entries(types).map(([t, l]) => [t, l + " (" + pool.filter((r) => r.kind === t).length + ")"])), kind)}${pick("trYear", "År", years, year)}${pick("trFlag", "Undersøk", filters, "alle")}</div><p>${desc[kind]} Tallene viser ikke betalinger.</p><div id="trList"></div>${method()}`,
    );
  }
  function list(fn) {
    return items.length
      ? items.slice(0, take).map(fn).join("") +
          (items.length > take
            ? `<button id="trMore">Vis flere · ${items.length - take} gjenstår</button>`
            : "")
      : empty;
  }
  const flags = {
    leaders: "Økt lederandel",
    dual: "Flere årsverk og mer konsulentbruk",
    volume: "Lavere aktivitet uten lavere drift",
  };
  const line = (values) => {
    const lo = Math.min(...values),
      hi = Math.max(...values);
    return `<svg role="img" aria-label="Utvikling over tid, egen skala" viewBox="0 0 170 40" class="trLine"><polyline fill="none" stroke="#02756b" stroke-width="2.8" points="${values.map((z, i) => [(i * 166) / (values.length - 1) + 2, 36 - (32 * (z - lo)) / (hi - lo || 1)].join(",")).join(" ")}"/></svg>`;
  };
  function stateRow(r, model) {
    const [x, , z] = r.years;
    const [growth, staff, leader, consult] = r.features;
    const title = r.flags.map((v) => flags[v]).join(" · ");
    const vars = ["Drift", "Årsverk", "Lederandel", "Konsulentandel"];
    const feature = [pct(growth), pct(staff), pp(leader), pp(consult)];
    const rank = model
      ? dataTable(
          ["Endring", "2023–25", "Robust z", "Median i utvalget"],
          vars.map((v, i) => [
            v,
            feature[i],
            fmt(r.robust[i], 2),
            i < 2 ? pct(p.params.center[i]) : pp(p.params.center[i]),
          ]),
        ) +
        hint(
          "Persentiler · Isolation Forest " +
            fmt(r.rank[0]) +
            " · LOF 10 naboer " +
            fmt(r.rank[1]) +
            " · LOF 20 naboer " +
            fmt(r.rank[2]),
        )
      : "";
    const measurements = dataTable(
      [
        "År",
        "Drift",
        "Konsulenter",
        "Årsverk",
        "Ansatte",
        "Ledere",
        "Lederandel",
        "Konsulentandel",
      ],
      r.years.map(([cost, c, n, people, leaders, l, s], i) => [
        2023 + i,
        cash(cost),
        cash(c),
        fmt(n),
        fmt(people, 0),
        fmt(leaders, 0),
        fmt(l, 2) + " %",
        fmt(s, 2) + " %",
      ]),
    );
    const outputs = r.flags.includes("volume")
      ? a.entities[r.key].outputs
          .map(
            (m) =>
              `<p>${link(m.src, m.name)} · ${fmt(m.x, 0)} → ${fmt(m.z, 0)} ${esc(m.unit)} (2024–25)</p>`,
          )
          .join("")
      : "";
    return row(
      `<small>${model ? (r.signal ? "Felles signal" : "Modellkontroll") : esc(title || "Tallgrunnlag")} · 2023–25</small>${esc(r.name)}`,
      rank +
        measurements +
        outputs +
        hint(
          "2025-kroner. Endret mandat, organisering, bemanningssammensetning eller prosjektfaser kan påvirke tallene.",
        ) +
        links(r.key, model ? "monster" : "kostnad") +
        memo(
          r.key,
          r.name,
          "perioden 2023–2025. Jeg ber om bemanningsoversikter med ledere og årsverk, konsulentavtaler for konto 670–673 og dokumentasjon om oppgaveendringer i perioden",
        ),
      model
        ? `Laveste persentil ${fmt(Math.min(...r.rank))}`
        : `Drift ${pct(growth)} · årsverk ${pct(staff)}`,
    );
  }
  function townRow(r) {
    return row(
      `<small>Innleie av sykepleiere · 2024–25</small>${esc(r.name)}`,
      nums(
        ["2024", cash(r.previous)],
        ["2025", cash(r.now)],
        ["Per innbygger 2025", fmt(r.per, 2) + " kr"],
      ) +
        hint(
          "Innrapporterte utgifter til private byråer. Rapportert null gjelder kun denne kartleggingen.",
        ) +
        links(r.key, "kostnad") +
        memo(
          r.key,
          r.name + " kommune",
          "innleie av sykepleiere i 2024 og 2025. Jeg ber om fakturaoversikt, timepriser, antall timer, ledige stillinger og bemanningsplaner",
        ),
      kr(r.now - r.previous, true) + " kr",
    );
  }
  function shiftRow(r) {
    const [y, x, z, fit] = r.change;
    return row(
      `<small>Mulig nivåskifte fra ${y}</small>${esc(r.name)}`,
      nums(
        ["Median før", cash(x)],
        ["Median fra " + y, cash(z)],
        ["Redusert absolutt feil", fmt(fit) + " %"],
      ) +
        dataTable(
          ["År", "Drift i 2025-kroner"],
          r.values.map((x, i) => [2016 + i, cash(x)]),
        ) +
        links(r.key, "monster"),
      line(r.values) + pct(100 * (z / x - 1)),
    );
  }
  const sources = () =>
    hint(
      link("https://statsregnskapet.dfo.no/last-ned", "DFØ") +
        " · " +
        link("https://www.ssb.no/statbank/table/12623/", "SSB 12623") +
        " · " +
        link("https://www.ssb.no/statbank/table/12827/", "SSB 12827") +
        " · " +
        link(
          "https://www.nsf.no/artikkel/fall-i-vikarutgifter-i-kommunene",
          "NSF og Zynk",
        ),
    );
  function patterns(id, model) {
    const k = /^\d{4}(\d{5})?$/.test(id) ? id : "";
    const choices = model
      ? {
          all: "Alle virksomheter",
          signal: "Tre samstemte utslag",
          shift: "Nivåskifter 2016–25",
        }
      : {
          all: "Statlige i utvalget",
          ...flags,
          town: "Kommuner · innleie",
          surge: "Økt innleie",
        };
    const selected =
      k.length === 4 && !model
        ? "town"
        : Object.hasOwn(choices, id)
          ? id
          : "all";
    const fit = p.fit;
    const note = model
      ? "Modellene ser etter uvanlige kombinasjoner av endringer i reell drift, årsverk, lederandel og konsulentandel. Alle tre persentilene må være minst 95 for et felles signal. Persentiler er rangeringer i utvalget, ikke sannsynligheter for feil."
      : "Skiller vekst i lederandel og avtalte årsverk fra endring i konsulentutgifter. Lederandel er ikke det samme som administrasjon. Endringene måles i faste 2025-kroner.";
    update = () => {
      const view = $("trMode").value;
      const q = $("trQ").value.trim().toLowerCase();
      const town = ["town", "surge"].includes(view),
        shift = view === "shift";
      const collection = town ? p.towns : shift ? p.shifts : p.state;
      items = collection.filter(
        (r) =>
          (!k || r.key === k) &&
          [r.name, r.key].join(" ").toLowerCase().includes(q) &&
          (view === "signal"
            ? r.signal
            : view === "surge"
              ? r.flag
              : Object.hasOwn(flags, view)
                ? r.flags.includes(view)
                : true),
      );
      items.sort((a, b) =>
        town
          ? b.now - b.previous - (a.now - a.previous)
          : shift
            ? Math.abs(b.change[2] - b.change[1]) -
              Math.abs(a.change[2] - a.change[1])
            : model
              ? Math.min(...b.rank) - Math.min(...a.rank)
              : b.flags.length - a.flags.length ||
                b.years[2][0] - a.years[2][0],
      );
      const why = town
        ? "Private byråer for sykepleiere · 2024–25. Filter for vekst krever minst 1 mill. kr og 20 % økning, eller minst 1 mill. fra null. Pris og timer er ikke skilt."
        : shift
          ? "Ser etter to nivåer med minst tre år på hver side og minst 15 % forskjell i median. Jevn vekst kan også gi utslag. Miniatyrgrafene har egen skala."
          : "Statlige virksomheter med komplett grunnlag · 2023–25. Aktivitetskontrollen gjelder 2024–25.";
      $("trList").innerHTML =
        hint(items.length + " treff · " + why) +
        list(town ? townRow : shift ? shiftRow : (r) => stateRow(r, model));
    };
    const panel = box(
      `<h2>Følger årsverk og konsulentkjøp hverandre?</h2>${nums(["Virksomheter", fit.n, "2019–2025 · balansert panel"], ["Estimert elastisitet", fmt(fit.beta, 3), "Faste effekter for år og virksomhet"], ["95 % intervall", fit.interval.map((x) => fmt(x, 3)).join(" til "), "999 bootstrap-utvalg"])}<p>${fit.interval[0] <= 0 && fit.interval[1] >= 0 ? "Intervallet omfatter null. Vi kan ikke fastslå at antall årsverk øker eller synker med konsulentutgiftene." : "Intervallet utelukker null i denne spesifikasjonen."} Koeffisienten viser anslått prosentvis endring i avtalte årsverk ved én prosent økning i reelle konsulentkjøp.</p>${hint("2019–23 · " + fmt(fit.early, 3) + " &nbsp; 2024–25 · " + fmt(fit.late, 3) + ". Endret arbeidsmengde kan drive begge variablene. Sammenhengen kan ikke tolkes som årsak.")}<button id="trPanel">Last ned paneldata ↓</button>`,
    );
    return (
      box(
        `<div class="line"><h2>${model ? "Uvanlige endringer" : "Hva driver kostnadene?"}</h2>${exports}</div><p>${note}</p>${model ? nums(["Undersøkt", p.state.length, "2023–25"], ["Felles signal", p.state.filter((r) => r.signal).length, "Isolation Forest og LOF"], ["Mulige nivåskifter", p.shifts.length, "2016–25"]) : nav(jump("kostnad/leaders", "Lederandel") + jump("kostnad/dual", "Konsulenter") + jump("kostnad/town", "Vikarbyrå") + jump("liste/step", "Budsjettløft over tre år") + jump("leveranse", "Digitaliseringsgevinster"))}${k ? nav(jump(model ? "monster" : "kostnad", "Fjern virksomhetsfilter")) : ""}<div class="trFilters">${find}${pick("trMode", "Kontroll", choices, selected)}</div><div id="trList"></div>${sources()}${method()}`,
      ) + (model ? panel : "")
    );
  }
  function docLink(k, n) {
    return link(
      d.sources[k][0] + "#page=" + n,
      (k === "letter"
        ? "Tildelingsbrev"
        : k === "rr"
          ? "Riksrevisjonen"
          : "Årsrapport 2025") +
        " s. " +
        n,
    );
  }
  function docRow(r) {
    const project = r.kind === "project",
      progress = r.kind === "progress",
      benefit = r.kind === "benefit";
    const agency = a.entities[r.org].name;
    const val = (x) =>
      x == null
        ? "Mangler"
        : fmt(x, Number.isInteger(x) ? 0 : 1) + " " + r.unit;
    const status = project
      ? kr(r.delta * 1e6, true) + " kr"
      : progress
        ? "Under gjennomføring"
        : benefit
          ? r.result == null
            ? "Ikke oppgitt"
            : "Rapportert gevinst"
          : (r.kind === "min" ? 1 : -1) * (r.result - r.plan) >= 0
            ? "Nådd"
            : "Ikke nådd";
    const desc = project
      ? "Styringsramme P50 og sluttkostnad er indeksert. Rapportert avvik kan avvike fra differansen mellom avrundede beløp. P50 er ikke øvre kostnadsramme."
      : esc(r.note);
    return row(
      `<small>${esc(agency)} · ${r.date}</small>${esc(r.name)}`,
      nums(
        [
          project ? "Styringsramme" : progress ? "Kostnadsramme" : "Mål",
          val(r.plan),
        ],
        [
          project ? "Sluttkostnad" : progress ? "Brukt hittil" : "Rapportert",
          val(r.result),
        ],
        [project ? "Avvik" : "Vurdering", project ? pct(r.percent) : status],
      ) +
        hint(desc) +
        `<p>${docLink(r.key, r.page)} ${project ? " · " + docLink("letter", 38) : ""}</p>` +
        links(r.org, "leveranse") +
        memo(
          r.org,
          agency,
          r.name +
            " (" +
            r.date +
            "). Jeg ber om opprinnelig beslutningsgrunnlag, mål, endringsvedtak og siste dokumenterte resultat eller sluttoppgjør",
        ),
      status,
    );
  }
  const keywords = {
    saving: "Innsparing",
    benefit: "Gevinstrealisering",
    delay: "Forsinkelse",
    target: "Resultatkrav",
    project: "Prosjektkostnad",
    work: "Nedbemanning",
    consult: "Konsulenter",
  };
  function docs(id) {
    const choices = {
      all: "Alle virksomheter",
      ...Object.fromEntries(
        documents.flatMap((r) => r.orgs.map((k) => [k, a.entities[k].name])),
      ),
    };
    const selected = Object.hasOwn(choices, id) ? id : "all";
    update = () => {
      const org = $("trMode").value,
        topic = $("trTopic").value,
        q = $("trQ").value.toLowerCase().trim();
      items = documents.filter(
        (r) =>
          (org === "all" || r.orgs.includes(org)) &&
          (topic === "all" || r.hits?.[topic]) &&
          [r.url, ...r.orgs, ...r.orgs.map((k) => a.entities[k].name)]
            .join(" ")
            .toLowerCase()
            .includes(q),
      );
      $("trList").innerHTML =
        hint(items.length + " dokumenter i utvalget") +
        list((r) => {
          const title = r.orgs.map((k) => a.entities[k].name).join(" · ");
          const hits = Object.entries(r.hits || {}).filter(
            ([k]) => topic === "all" || k === topic,
          );
          return row(
            `<small>${esc(new URL(r.url).hostname)} · ${r.pages || "–"} sider</small>${esc(title)}`,
            link(r.url, "Originaldokument") +
              hits
                .map(
                  ([k, pages]) =>
                    "<p><b>" +
                    keywords[k] +
                    "</b> · " +
                    pages
                      .map((n) => link(r.url + "#page=" + n, "s. " + n))
                      .join(" · ") +
                    "</p>",
                )
                .join("") +
              hint(
                r.hash ? "SHA-256 " + r.hash : "Dokumentet kunne ikke leses.",
              ) +
              nav(
                r.orgs
                  .map((k) => jump("etat/" + k, a.entities[k].name))
                  .join(""),
              ),
            r.error ? "Utilgjengelig" : hits.length + " tema",
          );
        });
    };
    return box(
      `<div class="line"><h2>Finn kildesiden</h2>${exports}</div><p>Søk i registeret over dokumenter. Et tema betyr at en side inneholder et søkeord. Åpne originalen for å se hva som er planlagt og hva som er gjennomført.</p>${nums(
        ["Dokumenter", documents.length],
        [
          "Leste sider",
          fmt(
            documents.reduce((s, r) => s + (r.pages || 0), 0),
            0,
          ),
        ],
        ["Ikke lest", documents.filter((r) => r.error).length],
      )}<div class="trFilters">${find}${pick("trMode", "Virksomhet", choices, selected)}${pick("trTopic", "Tema", { all: "Alle tema", ...keywords }, "all")}</div><div id="trList"></div>${method()}`,
    );
  }
  function delivery(id) {
    const selected = d.rows.some((r) => r.org === id) ? id : "all";
    const projects = d.rows.filter((r) => r.kind === "project");
    update = () => {
      const k = $("trMode").value,
        q = $("trQ").value.toLowerCase().trim();
      items = d.rows
        .filter(
          (r) =>
            (k === "all" || r.org === k) &&
            [r.name, a.entities[r.org].name, r.org, r.note]
              .join(" ")
              .toLowerCase()
              .includes(q),
        )
        .sort((a, b) => (b.delta || 0) - (a.delta || 0));
      $("trList").innerHTML =
        hint(
          items.length + " dokumenterte sammenligninger og kildeopplysninger",
        ) + list(docRow);
    };
    return (
      box(
        `<div class="line"><h2>Mål og rapporterte resultater</h2>${exports}</div><p>Velg en rad for mål, faktisk resultat, sidehenvisning og innsynsutkast. Prosjektkostnad, rapportert gevinst og tjenestemål vurderes separat.</p><div class="trFilters">${find}${pick("trMode", "Virksomhet", { all: "Alle virksomheter", ...Object.fromEntries(d.rows.map((r) => [r.org, a.entities[r.org].name])) }, selected)}</div><div id="trList"></div>${method()}`,
      ) +
      box(
        `<h2>Avstemming · Statens vegvesen</h2>${nums(["Sluttoppgjør", projects.length, "2022–2025 · tabell 3"], ["Over styringsrammen", projects.filter((r) => r.delta > 0).length, "Indeksert P50"], ["Rapportert nettoavvik", cash(d.total * 1e6), "Alle prosjektene i tabellen"])}<p>Avrundede avvik summerer seg til ${fmt(
          projects.reduce((s, r) => s + r.delta, 0),
          0,
        )} mill. kr. Teksten oppgir ${fmt(d.total, 0)} mill. kr. Forskjellen er forenlig med avrunding.</p>${docLink("971032081", 141)} · ${docLink("971032081", 146)}`,
      )
    );
  }
  function csv(data) {
    const headers = [...new Set(data.flatMap((r) => Object.keys(r)))];
    const cell = (v) => {
      let s =
        v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
      if (typeof v === "string" && /^\s*[=+@-]/.test(s)) s = "'" + s;
      return '"' + s.replaceAll('"', '""') + '"';
    };
    return (
      "\ufeff" +
      [headers, ...data.map((r) => headers.map((k) => r[k]))]
        .map((r) => r.map(cell).join(";"))
        .join("\r\n")
    );
  }
  async function show(data, writer, tab, id, hash) {
    a = data;
    save = writer;
    take = 30;
    if (!ready)
      ready = Promise.all(
        ["flowData", "patternData", "deliveryData", "evidenceData"].map(decode),
      );
    [f, p, d, documents] = await ready;
    if (location.hash !== hash || !$("traceArea")) return;
    const [, , , which, when] = hash.split("/");
    const area = $("traceArea");
    area.innerHTML =
      tab === "strom"
        ? flows(id, which, when)
        : tab === "kilder"
          ? docs(id)
          : tab === "leveranse"
            ? delivery(id)
            : patterns(id, tab === "monster");
    update();
    area.oninput = (e) => {
      if (e.target.id === "trQ") {
        take = 30;
        update();
      }
    };
    area.onchange = (e) => {
      if (["trKind", "trYear"].includes(e.target.id))
        location.hash =
          "#revisjon/strom/" +
          (id || "alle") +
          "/" +
          $("trKind").value +
          "/" +
          (e.target.id === "trKind" ? "alle" : $("trYear").value);
      if (e.target.id === "trMode")
        location.hash = "#revisjon/" + tab + "/" + e.target.value;
      else if (["trTopic", "trFlag"].includes(e.target.id)) {
        take = 30;
        update();
      }
    };
    area.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.id === "trMore") {
        take += 30;
        update();
      }
      if (b.id === "trPanel")
        save("panel.json", {
          years: [2019, 2020, 2021, 2022, 2023, 2024, 2025],
          units: ["Konsulentutgift 2025-kr", "Avtalte årsverk"],
          rows: p.paired,
          fit: p.fit,
        });
      if (b.id === "trJson")
        save(tab + ".json", {
          rows: items,
          sources:
            tab === "strom"
              ? f.sources
              : tab === "leveranse"
                ? d.sources
                : tab === "kilder"
                  ? undefined
                  : a.sources,
        });
      if (b.id === "trCsv")
        save(
          tab + ".csv",
          csv(
            tab === "leveranse"
              ? items.map((r) => ({
                  ...r,
                  url: d.sources[r.key][0] + "#page=" + r.page,
                }))
              : items,
          ),
          "text/csv;charset=utf-8",
        );
      if (b.hasAttribute("data-trdraft"))
        save(
          "innsyn.txt",
          b.closest("details").querySelector("textarea").value,
          "text/plain;charset=utf-8",
        );
    };
  }
  return {
    show,
    tabs,
    related: (data, k, tab) => {
      a = data;
      return links(k, tab);
    },
  };
})();
