"use strict";
const serviceView = (() => {
  // Cost groups use KOSTRA function numbers or the sector index in municipal.py.
  const groups = [
    [
      "232",
      "Helsestasjon og skolehelse",
      "Tiden for hjemmebesøk regnes fra hjemkomst etter fødsel. For jordmor var grensen to døgn i 2017 og tre døgn fra 2018. Utgiftene omfatter også skolehelsetjenesten.",
      [
        ["nurse", "Hjemmebesøk av helsesykepleier innen 14 dager", "%", 1],
        ["midwife", "Hjemmebesøk av jordmor (tre døgn fra 2018)", "%", 1, 2018],
        ["infant", "Undersøkt innen åttende leveuke", "%", 1],
        ["school", "Helseundersøkelse på 1. trinn", "%", 1, 2019],
      ],
    ],
    [
      "241",
      "Diagnose, behandling og rehabilitering",
      "Fastlegeordningen er en del av området. En liste uten fast lege kan ha vikar. Tallene viser ikke ventetid for legetime.",
      [
        ["12005_4", "Pasienter på liste uten fast lege", "%", 1],
        ["12005_3", "Antall pasienter på liste uten fast lege", "", 0],
        ["12005_5", "Åpne fastlegelister", "", 0],
        ["12005_14", "Fastlegekonsultasjoner i praksiskommunen", "", 0],
      ],
    ],
    [
      "253",
      "Helse og omsorg i institusjon",
      "Drift uten egne utgifter til lokaler (261). Flere oppholdsdøgn viser økt aktivitet. Legetimer og legevurderinger belyser oppfølgingen.",
      [
        ["12292_37", "Oppholdsdøgn i institusjon", "døgn", 0],
        ["12292_38", "Oppholdsdøgn ved tidsbegrenset opphold", "døgn", 0],
        ["12293_2", "Langtidsbeboere vurdert av lege siste år", "%", 1],
        ["12209_11", "Legetimer per uke per sykehjemsbeboer", "t", 2],
        ["12209_7", "Innbyggere 80+ med institusjonsopphold", "%", 1],
        ["12209_8", "Brukertilpassede enerom med eget bad og toalett", "%", 1],
      ],
    ],
    [
      "254",
      "Hjemmetjenester",
      "Tildelte timer kan avvike fra utførte timer. Flere med omfattende behov kan øke kostnadene selv når antall brukere faller. Fra 2024 summeres funksjon 257 og 258 i stedet for 254.",
      [
        ["12292_13", "Tildelte timer i uken i snitt", "t", 1],
        [
          "12292_15",
          "Tildelte timer med helsetjenester i hjemmet per uke",
          "t",
          1,
        ],
        ["12292_9", "Brukere av hjemmetjenester", "", 0],
        ["12292_24", "Brukere med omfattende bistandsbehov", "", 0],
        ["12209_5", "Innbyggere 80+ med hjemmetjenester", "%", 1],
      ],
    ],
    [
      "234",
      "Aktivisering og service",
      "Dagaktivitet for 67–79-åringer er én del av dette området.",
      [
        ["12209_12", "Innbyggere 67–79 år med dagaktivitetstilbud", "%", 2],
        ["12292_18", "Brukere 67–79 år av dagaktivitetstilbud", "", 0],
      ],
    ],
    [
      "FGK9",
      "Helse og omsorg samlet",
      "Kompetanse og bemanning gjelder omsorgstjenestene. Kostnadene dekker hele helse- og omsorgsområdet.",
      [
        ["12209_3", "Brukerrettede årsverk med helsefaglig utdanning", "%", 1],
        ["12209_4", "Årsverk per bruker av omsorgstjenesten", "årsverk", 2],
      ],
    ],
    [
      0,
      "Barnehage",
      "Ventelisten måler barn i kø, ikke antall dager i kø. Fra 2025 kan små tall være avrundet til null. Dekning og bemanning inkluderer private barnehager.",
      [
        ["13632_0", "Barn 0–5 år på venteliste", "", 0],
        ["13502_1", "Barn 1–5 år i barnehage", "%", 1],
        [
          "13502_4",
          "Korrigert antall barn per årsverk i grunnbemanningen",
          "",
          1,
        ],
        ["13502_5", "Barnehagelærere i grunnbemanningen", "%", 1],
      ],
    ],
    [
      1,
      "Grunnskole",
      "Nasjonale prøver fikk ny måleserie i 2022. Elevkull, eksamensordning og elevsammensetning kan påvirke resultatene.",
      [
        ["12255_4", "Lesing på 8. trinn, mestringsnivå 3–5", "%", 1, 2022],
        ["12255_5", "Regning på 8. trinn, mestringsnivå 3–5", "%", 1, 2022],
        ["12255_7", "Gjennomsnittlige grunnskolepoeng", "poeng", 1],
        [
          "12255_6",
          "Elever per lærer i ordinær undervisning (gruppestørrelse 2)",
          "",
          1,
        ],
      ],
    ],
    [
      2,
      "Barnevern",
      "SSB endret definisjonen av behandling innen tre måneder i 2024. Sakene kan ha ulik kompleksitet.",
      [
        ["12280_8", "Undersøkelser behandlet innen tre måneder", "%", 1, 2024],
        ["12280_7", "Barn med undersøkelse eller tiltak per årsverk", "", 1],
      ],
    ],
    [
      3,
      "Sosialsektoren",
      "Tilfeller er et mål på bruk og behov. Sosialhjelp er en del av sektoren. Serien begynner i 2022.",
      [
        ["14019_0", "Sosialhjelpstilfeller", "", 0],
        ["14019_3", "Sosialhjelpstilfeller på minst seks måneder", "", 0],
      ],
    ],
    [
      5,
      "Kultur",
      "Bibliotek og kulturskole utgjør bare deler av kulturutgiftene. Bruken påvirkes også av åpningstider og etterspørsel.",
      [
        ["13135_7", "Bibliotekbesøk per innbygger", "", 1],
        ["13135_8", "Bibliotekutlån per innbygger", "", 1],
        ["13135_9", "Barn 6–15 år i kulturskolen", "%", 1],
      ],
    ],
    [
      6,
      "Plan, byggesak og miljø",
      "Tiden er gjennomsnitt i kalenderdager for søknader med angitt frist eller for planforslag. Sjekk også hvor mange saker kommunen behandlet. Kostnadene dekker hele området.",
      [
        ["14304_8", "Behandlingstid, byggesak (12 uker)", "dager", 0],
        ["14304_9", "Behandlingstid, byggesak (3 uker)", "dager", 0],
        [
          "14304_2",
          "Tid fra komplett planforslag til endelig vedtak",
          "dager",
          0,
        ],
        ["14304_6", "Behandlede byggesøknader med 12 ukers frist", "", 0],
        ["14304_7", "Behandlede byggesøknader med 3 ukers frist", "", 0],
      ],
    ],
    [
      8,
      "Samferdsel",
      "Veistandard endres ofte gjennom investeringer over flere år. Her vises bare driftsutgifter.",
      [
        ["11816_1", "Kommunale veier og gater med belysning", "%", 1],
        ["11816_3", "Kommunale veier og gater uten fast dekke", "%", 1],
        ["11816_8", "Kommunal tilrettelegging for syklende", "km", 0],
      ],
    ],
    [
      9,
      "Vann, avløp og renovasjon",
      "Kostnadene gjelder alle tre tjenestene samlet. Hver indikator gjelder én del.",
      [
        ["11791_4", "Andel av vannleveransen som går tapt i lekkasjer", "%", 1],
        [
          "11791_3",
          "Innbyggere ved kommunale vannverk med tilfredsstillende E. coli-prøver",
          "%",
          1,
        ],
        [
          "11789_3",
          "Innbyggere tilknyttet anlegg som oppfyller rensekrav",
          "%",
          1,
        ],
        [
          "12263_1",
          "Avfall levert til materialgjenvinning, inkl. biologisk behandling",
          "%",
          1,
        ],
      ],
    ],
    [
      11,
      "Kommunale boliger",
      "Antall husstander på venteliste sier ikke hvor lenge de ventet. Søkergrunnlag og tildelingskrav påvirker avslag.",
      [
        ["12195_5", "Nye søkere som fikk avslag", "%", 1],
        ["13142_0", "Nye husstander på venteliste", "", 0],
        ["12195_1", "Kommunalt disponerte boliger per 1 000 innbyggere", "", 0],
        ["12195_2", "Boliger tilgjengelige for rullestolbrukere", "%", 1],
      ],
    ],
    [
      12,
      "Brann- og ulykkesvern",
      "Årlige branntall svinger, særlig i små kommuner. Tilsyn gjelder særskilte brannobjekter i kategori A.",
      [
        ["11997_10", "A-objekter med tilsyn i løpet av året", "", 0],
        ["11997_9", "Bygningsbranner", "", 0],
      ],
    ],
  ];
  const findGroup = (key) => groups.find((g) => g[3].some((m) => m[0] === key));
  const split = (item, a, b) => a < item[4] && b >= item[4];
  function cost(row, field) {
    if (!row) return null;
    if (field === "FGK9") return row.gross;
    if (field === "254") return municipalities.home(row, "parts");
    if (typeof field === "number") return row.sectors[field][0];
    return row.parts[{ 232: 0, 234: 2, 241: 3, 253: 4 }[field]];
  }
  let data,
    selected = "nurse",
    total = false,
    opened = false,
    overview = false;
  async function init() {
    data = await decode("serviceData");
  }
  function choose(key, scale) {
    if (findGroup(key)) selected = key;
    if (scale !== undefined) total = scale === "all";
  }
  function button(field, label) {
    const g = groups.find((g) => g[0] === field);
    return g
      ? `<button type="button" class="svLink" data-sv="${g[3][0][0]}">${label} ↗</button>`
      : label;
  }
  function draw({ a, b, code, peer, at, name, price, table }) {
    const group = findGroup(selected),
      [field, heading, note, items] = group;
    const m = items.find((i) => i[0] === selected);
    const ys = years.filter((y) => y >= a && y <= b);
    const read = (k, y, key) =>
      data.rows[k]?.[y]?.[data.keys.indexOf(key)] ?? null;
    const money = (k, y, f = field, absolute = total) => {
      const r = at(k, y),
        v = cost(r, f);
      return v == null ? null : price(v * 1000, y, b) / (absolute ? 1 : r.pop);
    };
    const showMoney = (v) =>
      v == null ? "–" : total ? kr(v) + " kr" : fmt(v, 0) + " kr";
    const show = (v, item = m) =>
      v == null ? "–" : fmt(v, item[3]) + (item[2] ? " " + item[2] : "");
    const warn = (item, k = code) =>
      item[2] === "%" && ys.some((y) => read(k, y, item[0]) > 100);
    const gap = (item, k = code) => {
      const [id, , unit, d] = item,
        x = read(k, a, id),
        z = read(k, b, id);
      if (x == null || z == null) return "–";
      if (split(item, a, b)) return "Seriebrudd";
      if (unit === "%" && Math.max(x, z) > 100) return "Sjekk tall";
      if (z === x) return "Uendret";
      const s = plus(z - x) + fmt(z - x, d);
      return s + (unit === "%" ? " pp" : unit ? " " + unit : "");
    };
    const [src, definition] = data.labels[selected];
    const x = money(code, a),
      z = money(code, b),
      p = read(code, a, selected),
      q = read(code, b, selected);
    const diff = gap(m);
    const basis = total ? "totalt" : "per innbygger";
    const growth = change(x, z);
    const summary = () => {
      if ([x, z, p, q].includes(null)) {
        const valid = ys.filter(
          (y) => money(code, y) != null && read(code, y, selected) != null,
        );
        const first = valid[0],
          last = valid.at(-1);
        return (
          "Mangler tall for startåret eller sluttåret. " +
          (valid.length >= 2 && !split(m, first, last)
            ? `<button data-svstart="${first}" data-svend="${last}">Vis ${first}–${last}</button>`
            : "Grafene viser hvilke år som har tall.")
        );
      }
      if (split(m, a, b))
        return `Målemetoden endret seg i ${m[4]}. Endring over bruddet er utelatt.`;
      if (diff === "Sjekk tall")
        return "En rapportert andel er over 100 %. Sjekk datagrunnlaget før du tolker utviklingen.";
      const costText =
        growth == null
          ? "Prosentvis vekst krever positive utgifter i startåret"
          : Math.abs(growth) < 0.05
            ? "Utgiftene var omtrent uendret"
            : `Utgiftene ${basis} ${growth > 0 ? "økte" : "falt"} ${fmt(Math.abs(growth), 1)} % etter prisjustering`;
      const subject =
        {
          "12292_37": "Antall oppholdsdøgn",
          "12292_38": "Antall oppholdsdøgn ved tidsbegrenset opphold",
          "13632_0": "Antall barn på venteliste",
          "12292_9": "Antall brukere av hjemmetjenester",
          "12005_14": "Antall fastlegekonsultasjoner",
          "12292_13": "Tildelt tid per uke",
          "12292_15": "Tildelt tid per uke",
        }[selected] || m[1];
      const amount =
        m[2] === "dager"
          ? `Behandlingstiden ble ${fmt(Math.abs(q - p), 0)} ${Math.abs(q - p) === 1 ? "dag" : "dager"} ${q < p ? "kortere" : "lengre"}`
          : m[2] === "%"
            ? `Andelen ${q > p ? "økte" : "falt"} med ${fmt(Math.abs(q - p), m[3])} prosentpoeng`
            : p > 0
              ? `${subject} ${q > p ? "økte" : "falt"} med ${fmt(Math.abs(change(p, q)), 1)} %`
              : `${subject} gikk fra 0 til ${show(q)}`;
      return (
        costText + ". " + (p === q ? "Målingen var uendret" : amount) + "."
      );
    };
    const days = (y) => read(code, y, "12292_37");
    const perDay = (y) =>
      days(y) > 0 && money(code, y, field, true) != null
        ? money(code, y, field, true) / days(y)
        : null;
    const daily =
      field === "253" && perDay(a) != null && perDay(b) != null
        ? `<p><b>Drift per oppholdsdøgn</b> · ${fmt(perDay(a), 0)} → ${fmt(perDay(b), 0)} kr (${pct(change(perDay(a), perDay(b)))}). Brutto drift på funksjon 253 delt på alle oppholdsdøgn, uten lokaler.</p>`
        : "";
    const plot = (label, list, format, delta, accent) => {
      const high = Math.max(0, ...list.filter((v) => v != null));
      return `<div class="svPlot ${accent}"><div><b>${label}</b><strong>${delta}</strong></div>${ys.map((y, i) => `<div class="svBar"><small>${y}</small><span><i style="width:${high && list[i] > 0 ? (100 * list[i]) / high : 0}%"></i></span><b>${format(list[i])}</b></div>`).join("")}</div>`;
    };
    const expanded = opened;
    const cols = expanded ? ys : [a, b];
    const link = (t) =>
      `<a href="https://www.ssb.no/statbank/table/${t}/" target="_blank" rel="noopener">SSB ${t} ↗</a>`;
    const costSrc = typeof field === "number" ? "12362" : "12367";
    const charge = (g) =>
      pct(change(money(code, a, g[0]), money(code, b, g[0])));
    const label = (item) =>
      `<button class="svLink" data-sv="${item[0]}" aria-pressed="${selected === item[0]}">${item[1]}</button>`;
    $("kmServices").innerHTML = `
    <div class="line"><h2>Kostnader og tjenester</h2><small>${name(code)} · ${a}–${b}</small></div>
    <div class="svControls">
    <label>Område<select id="svArea">${groups.map((g) => opt(g[3][0][0], g[1], g === group)).join("")}</select></label>
    <label>Hva vil du måle?<select id="svMetric">${items.map((i) => opt(i[0], i[1], i === m)).join("")}</select></label>
    <label>Brutto drift<select id="svScale">${opt("pc", "Per innbygger", !total) + opt("all", "Totalt", total)}</select></label></div>
    <p class="svSummary" aria-live="polite">${summary()}</p>
    <div class="km-grid">
    ${plot(
      "Drift " + basis + " · " + b + "-kr",
      ys.map((y) => money(code, y)),
      showMoney,
      pct(growth),
      "",
    )}
    ${plot(
      m[1],
      ys.map((y) => read(code, y, selected)),
      show,
      diff,
      "svValue",
    )}
    </div>
    ${daily}
    <p class="hint">${note} Grafene har hver sin skala. Samtidige endringer viser ikke at pengebruken var årsaken.</p>
    ${items.some((i) => warn(i) || warn(i, peer)) ? '<p class="svWarning">SSB har rapportert andeler over 100 % for minst ett målepunkt i utvalget. Kontroller tellegrunnlaget. Endringer med slike endepunkter vises ikke.</p>' : ""}
    ${["253", "254", "234", "FGK9"].includes(field) && a < 2019 && b >= 2019 ? '<p class="svWarning">Endret registrering i IPLOS i 2019 kan påvirke tallene for omsorgstjenester.</p>' : ""}
    <div class="line"><h3>${heading} · flere mål</h3><button ${ys.length === 2 ? "hidden" : ""} id="svYears" aria-expanded="${expanded}">${expanded ? "Vis start- og sluttår" : "Vis alle år"}</button></div>
    ${table(
      ["Målepunkt", ...cols, "Endring", name(peer) + " · endring"],
      [
        [
          "Drift " + basis,
          ...cols.map((y) => showMoney(money(code, y))),
          pct(growth),
          pct(change(money(peer, a), money(peer, b))),
        ],
        ...items.map((i) => [
          label(i),
          ...cols.map((y) => show(read(code, y, i[0]), i)),
          gap(i),
          gap(i, peer),
        ]),
      ],
      "Tjenester og drift i " + heading,
    )}
    <p class="hint">Velg et målepunkt for å bytte graf. «pp» betyr prosentpoeng. «–» betyr at tall mangler eller at vekst ikke kan beregnes. Siste kolonne viser endringen i sammenligningskommunen.</p>
    <details class="svSources"><summary>Datagrunnlag og avgrensning</summary>
    <p>${link(src)} · ${esc(definition)}. ${link(costSrc)} · ${heading} ${typeof field === "number" ? "" : "(" + (field === "254" ? "254 / 257 + 258" : field) + ")"}. Brutto drift er KPI-justert til ${b}-kroner. Valget per innbygger eller totalt gjelder bare kostnadene. Prosenttall viser andeler slik SSB har publisert dem.</p>
    <p>Indikatorene viser aktivitet, kapasitet, tilgjengelighet eller resultater. Ingen av dem måler hele tjenestens kvalitet. Befolkning, behov, rapportering og sakstyper kan påvirke tallene. Områder uten valgt målepunkt vises kun i regnskapsoversikten.</p>
    ${field === "254" ? '<p><a href="https://www.helsedirektoratet.no/statistikk/kvalitetsindikatorer/kommunale-helse-og-omsorgstjenester/ventetid-p%C3%A5-hjemmetjenester" target="_blank" rel="noopener">Ventetid på helsetjenester i hjemmet ↗</a> har ikke en oppdatert sammenlignbar serie her. Tildelte timer måler omfang.</p>' : ""}
    </details>
    <button id="svAll" aria-expanded="${overview}">${overview ? "Skjul oversikten" : "Sammenlign alle " + groups.length + " områder"}</button>
    ${
      overview
        ? table(
            [
              "Område",
              "Drift " + basis,
              "Eksempel på målepunkt",
              a,
              b,
              "Endring",
            ],
            groups.map((g) => {
              const i = g[3][0];
              return [
                button(g[0], g[1]),
                charge(g),
                esc(i[1]),
                show(read(code, a, i[0]), i),
                show(read(code, b, i[0]), i),
                gap(i),
              ];
            }),
            "Kostnadsvekst og én indikator per område",
          )
        : ""
    }`;
  }
  const path = () => selected + (total ? "/all" : "");
  function bind(root, render) {
    function refresh(focus, scroll) {
      render();
      const parts = location.hash.split("/").slice(0, 5);
      if (parts.length === 5)
        history.replaceState(null, "", parts.join("/") + "/" + path());
      $(focus)?.focus({ preventScroll: true });
      if (scroll) $("kmServices").scrollIntoView();
    }
    root.addEventListener("change", (e) => {
      const { id, value } = e.target;
      if (id === "svArea" || id === "svMetric") choose(value);
      else if (id === "svScale") total = value === "all";
      else return;
      refresh(id, false);
    });
    root.addEventListener("click", (e) => {
      const t = e.target.closest("button");
      if (!t) return;
      if (t.dataset.sv) {
        choose(t.dataset.sv);
        refresh("svMetric", true);
      }
      if (t.id === "svYears") {
        opened = t.getAttribute("aria-expanded") !== "true";
        refresh("svYears", false);
      }
      if (t.id === "svAll") {
        overview = !overview;
        refresh("svAll", false);
      }
    });
  }
  return {
    init,
    draw,
    bind,
    choose,
    button,
    groups,
    split,
    cost,
    expand: (value) => {
      opened = value;
    },
    path,
  };
})();
if (typeof module !== "undefined") module.exports = serviceView.groups;
