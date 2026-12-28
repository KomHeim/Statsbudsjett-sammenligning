"use strict";
const auditView = (() => {
  let data,
    results,
    table,
    shown = [],
    selection,
    loading;
  const route = (path = "") => "#revisjon" + (path ? "/" + path : "");
  const jump = (path, text) => `<a href="${route(path)}">${esc(text)}</a>`;
  const sources = (t) =>
    link("https://www.ssb.no/statbank/table/" + t + "/", "SSB " + t);
  const number = (n, d = 1) => (n == null ? "–" : fmt(n, d));
  const money = (n) => (n == null ? "–" : kr(n) + " kr");
  const val = (n, u) =>
    u === "kr"
      ? money(n)
      : number(n, u === "mål" || u === "kr/døgn" ? 0 : 2) + " " + u;
  const grouped = (items) =>
    Object.groupBy
      ? Object.groupBy(items, (x) => x.kind)
      : items.reduce((a, x) => {
          (a[x.kind] ??= []).push(x);
          return a;
        }, {});
  const rules = {
    dec: [
      "Desemberforbruk",
      "Beløp over historisk andel",
      "Desemberandelen er minst 2 prosentpoeng over medianen fra fem foregående år. Robust z-skår må være minst 3,5. Referansebeløpet er medianandelen ganger årets drift.",
      "Faktureringsdato, utsatt leveranse eller periodisering kan flytte utgifter mellom måneder.",
      "bilagsoversikt for november og desember med bokføringsdato, leveranseperiode, beløp, artskonto og eventuelle periodiseringsbilag",
    ],
    consult: [
      "Vedvarende konsulentbruk",
      "Konsulentutgift",
      "Minst 10 % av driftsutgiftene på artskonto 670–673 i tre år på rad, og minst én million kroner siste år. 10 % er en valgt terskel.",
      "Spesialkompetanse, store prosjekter og utkontraktering kan gi en høy andel. Innleid personell på konto 674 er utelatt.",
      "oversikt over konsulentavtaler, avrop, fakturert beløp per avtale og dokumenterte vurderinger av intern kapasitet",
    ],
    step: [
      "Budsjettløft i minst tre år",
      "Vekst fra referansen",
      "Saldert budsjett i faste priser steg minst 25 % fra medianen av tre tidligere år. Begge påfølgende år lå minst 20 % over. Økningen var minst 10 mill. kr alle tre år. Siste treff per kode vises.",
      "Regelverk, nye mottakere og endringer i oppgaver kan forklare et høyere nivå. En midlertidig intensjon må dokumenteres separat.",
      "grunnlaget for den økte bevilgningen, anslag for målgruppen og eventuelle sluttdatoer eller senere vedtak om videreføring",
    ],
    current: [
      "Vekst hittil i år",
      "Reell økning",
      "Mer enn 15 % og over 10 mill. kr høyere drift enn i samme måneder året før, regnet i 2025-kroner. KPI etter 2025 er et anslag.",
      "Betalingsplaner, flytting av oppgaver og endret kontering kan slå kraftig ut. Delår gir ikke grunnlag for å anslå hele året.",
      "perioderegnskap og avviksforklaring, inkludert overførte oppgaver, engangsutgifter og endret betalingsplan",
    ],
    output: [
      "Mindre aktivitet per krone",
      "Økt drift",
      "Driften økte mer enn 5 % reelt. Alle tilgjengelige, positive volumserier i antall falt mer enn 5 % per driftskrone. Tabellen viser det minste relative fallet.",
      "Lavere etterspørsel, vanskeligere saker eller bedre kvalitet kan forklare utviklingen. Total drift dekker også andre oppgaver.",
      "produksjonstall fordelt på sakstype, ressursbruk per oppgave og målinger av kvalitet og kompleksitet",
    ],
    gap: [
      "Mangler resultatserie",
      "Drift i 2025",
      "Ingen resultatindikator har verdi i begge år i dette datasettet, selv om drift er sammenlignbar. Beløpet gjelder hele virksomheten.",
      "Resultater kan være målt internt eller publisert i andre kilder. Fravær i datasettet er ikke bevis på mangelfull intern styring.",
      "resultatrapporter for kjerneoppgavene, definisjoner av målene og sammenlignbare tall over tid",
    ],
    activity: [
      "Bare aktivitetsmål",
      "Drift i 2025",
      "Kun aktivitetsmål er sammenlignbare i datasettet. Antall mål utover aktivitet sammenlignes med terskelen ett.",
      "Kvalitet, frister og virkninger kan være omtalt i andre dokumenter. Flere saker sier lite om resultatet for brukerne.",
      "målinger av behandlingstid, feil, kvalitet og brukertilfredshet knyttet til rapportert aktivitet",
    ],
    peer: [
      "Utgift per institusjonsdøgn",
      "Brutto drift på funksjon 253",
      "Over 15 % høyere døgnutgift enn gruppemedianen og over øvre grense i intervallet for medianen. Det kreves også tre referanser med minst like høye verdier på to oppfølgingsmål.",
      "Pleiebehov, ledige plasser, avstander og kjøp fra andre kommuner påvirker forholdstallet. Beløpet gjelder hele funksjonen.",
      "fordeling av funksjon 253 på bemanning, vikarer og tjenestekjøp, oppholdsdøgn etter type og opplysninger om beleggsgrad",
    ],
  };
  const gap = (f) => ["gap", "activity"].includes(f.kind);
  const status = (f) =>
    gap(f) ? "Dokumentasjonsgap i data" : "Statistisk signal";
  const tabs = {
    "": "Observasjoner",
    etat: "Statlige virksomheter",
    kommune: "Institusjonsomsorg",
    ...traceView.tabs,
    tester: "Hypoteser",
    metode: "Datakvalitet",
  };
  const input = (id, title, options, current) =>
    `<label>${title}<select id="${id}">${options.map(([k, v]) => opt(k, v, String(k) === String(current))).join("")}</select></label>`;
  const search = (id, placeholder, value = "") =>
    `<label>Søk<input type="search" id="${id}" value="${esc(value)}" placeholder="${placeholder}"></label>`;
  const shell = (tab, content) =>
    `<div class="intro line"><h1>Revisjonsoversikt</h1><span class="hint">DFØ til ${data.sources[data.latest].months}/${data.latest} · Årsregnskap til 2025</span></div><div class="avNav">${Object.entries(
      tabs,
    )
      .map(
        ([k, l]) =>
          `<a aria-current="${k === tab ? "page" : "false"}" href="${route(k)}">${l}</a>`,
      )
      .join("")}</div>${content}`;
  const stat = (label, v, more = "") =>
    `<div><small>${label}</small><b>${v}</b><small>${more}</small></div>`;
  const tiles = (...items) => `<div class="avStats">${items.join("")}</div>`;
  const exports = `<div class="avSave"><button id="avCsv">CSV ↓</button><button id="avJson">JSON ↓</button></div>`;
  const opts = (obj) =>
    Object.entries(obj)
      .map(([k, v]) => [k, v.name])
      .sort((a, b) => a[1].localeCompare(b[1], "nb"));
  const post = (k, y) =>
    db.posts[+k]?.[y]
      ? `<button class="svLink" data-avpost="${+k}" data-avy="${y}">${code(+k)} ↗</button>`
      : esc(k);
  const yearsOf = (f) =>
    [f.year - ({ step: 5, dec: 5, consult: 2 }[f.kind] || 1), f.year].join("–");
  let category = "",
    query = "",
    period = "",
    order = "recent",
    limit = 40;
  function overview(kind) {
    if (rules[kind]) {
      category = kind;
      query = "";
      period = "";
    }
    const bins = grouped(data.findings);
    const count = (k) => bins[k]?.length || 0;
    const types = [
      "dec",
      "consult",
      "step",
      "current",
      "output",
      "peer",
      "gap",
      "activity",
    ];
    return `<div class="box avSummary"><div class="line"><h2>Hva bør undersøkes?</h2>${jump("metode", "Metode og avgrensning →")}</div>
 <p>Velg en kontroll for å se beløp, mulige forklaringer og utkast til innsyn. En sak kan gi flere treff. Beløpene skal ikke summeres som innsparinger.</p>
 <div class="avCards">${types.map((k) => `<button data-filter="${k}"><span>${rules[k][0]}</span><b>${count(k)}</b><i style="width:${(100 * count(k)) / Math.max(...types.map(count), 1)}%"></i></button>`).join("")}</div>
 <small>Alle perioder · tallene viser antall treff, også gjentatte år for samme virksomhet.</small></div>
 <section class="box" id="avList"><div class="line"><h2 id="avCount"></h2>${exports}</div>
 <div class="avFilters">${search("avFind", "Virksomhet, post eller ID", query)}${input("avKind", "Kontroll", [["", "Alle kontroller"], ...types.map((k) => [k, rules[k][0]])], category)}${input("avYear", "Sluttår", [["", "Alle år"], ...[...new Set(data.findings.map((f) => f.year))].map((y) => [y, y])], period)}${input(
   "avSort",
   "Rekkefølge",
   [
     ["recent", "Nyeste først"],
     ["name", "Navn"],
     ["amount", "Størst beløp"],
   ],
   order,
 )}</div>
 <p class="hint" id="avGuide"></p><div id="avRows"></div></section>`;
  }
  function listing() {
    shown = data.findings.filter(
      (f) =>
        (!category || category === f.kind) &&
        (!period || +period === f.year) &&
        [f.id, f.name, rules[f.kind][0], f.kind === "step" ? code(+f.key) : ""]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
    if (order === "amount") shown.sort((a, b) => b.amount - a.amount);
    if (order === "name")
      shown.sort((a, b) => a.name.localeCompare(b.name, "nb"));
    $("avCount").textContent = shown.length + " observasjoner";
    $("avGuide").textContent = category
      ? rules[category][2]
      : "Beløpet kan være en differanse eller hele utgiften. Se beløpstypen under hvert tall.";
    document
      .querySelectorAll("[data-filter]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(category === b.dataset.filter)),
      );
    $("avRows").innerHTML = shown.length
      ? shown
          .slice(0, limit)
          .map(
            (f) =>
              `<a class="avRow" href="${route("sak/" + f.id)}"><div><b>${esc(f.kind === "step" ? code(+f.key) + " · " + f.name : f.name)}</b><small>${yearsOf(f)} · ${status(f)}</small></div><div>${rules[f.kind][0]}<small>${gap(f) ? "Ingen treff på målet" : val(f.reference, f.unit) + " → " + val(f.actual, f.unit)}</small></div><div><b>${money(f.amount)}</b><small>${rules[f.kind][1]} ›</small></div></a>`,
          )
          .join("") +
        (shown.length > limit ? '<button id="avMore">Vis flere</button>' : "")
      : "<p>Ingen treff i utvalget.</p>";
  }
  function monthChart(e, y) {
    const r = e.years[y],
      prev = e.years[y - 1];
    if (!r?.months) return "";
    const old = prev?.months || [];
    const high = Math.max(1, ...r.months, ...old);
    const bars = (v) =>
      `<i style="height:${(Math.max(0, v || 0) * 100) / high}%"></i>`;
    return `<div class="line"><h3>Månedsutgifter</h3><small>Løpende kroner · <span class="avKey"></span> ${y} ${old.length ? " · Grå " + (y - 1) : ""}</small></div>
 <div class="avBars">${r.months.map((v, i) => `<div><div>${old.length ? bars(old[i]) : ""}${bars(v)}</div><small>${"Jan Feb Mar Apr Mai Jun Jul Aug Sep Okt Nov Des".split(" ")[i]}</small></div>`).join("")}</div>
 <details><summary>Se månedsbeløp og korreksjoner</summary><p class="hint">Negative tall og manglende måneder har ingen søyle. Tabellen viser forskjellen.</p>${table(
   ["Måned", y - 1, y],
   r.months.map((v, i) => [i + 1, money(old[i]), money(v)]),
 )}</details>`;
  }
  function archive(f) {
    let name = f.name,
      target = f.key,
      via = "";
    if (f.kind === "step") {
      const records = Object.entries(db.arts[f.year]?.[f.key]?.[0] || {})
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1]);
      name = records[0]?.[0] || "";
      target = Object.keys(data.entities).find(
        (k) => data.entities[k].name === name,
      );
      via = name
        ? "Forslag basert på største positive regnskapsfører. Bekreft hvem som har dokumentene."
        : "Avklar hvilket departement som har dokumentene før utsending.";
    }
    const contact = data.contacts[target];
    const label =
      f.kind === "step"
        ? "kapittel/post " + code(+f.key) + " (" + f.name + ")"
        : f.name;
    const doc = `Til ${contact?.[1] || name || "[ansvarlig departement]"}\n\nJeg ber om innsyn i eksisterende dokumenter for ${label} for ${yearsOf(f)}${f.months ? ", avgrenset til de første " + f.months + " månedene i hvert år" : ""}.\n\nJeg ber særlig om ${rules[f.kind][4]}.\n\nBakgrunnen er en sammenligning av ${rules[f.kind][0].toLowerCase()} i åpne data. ${gap(f) ? "Jeg ønsker å finne ut hvilke mål som er dokumentert." : "Beregnet verdi er " + val(f.actual, f.unit) + " mot en referanse på " + val(f.reference, f.unit) + "."}\n\nJeg ønsker elektroniske kopier, gjerne i regnearkformat der det finnes. Personopplysninger kan sladdes. Dersom forespørselen er omfattende, ber jeg først om en dokumentoversikt.\n\nMed vennlig hilsen`;
    return `<div class="box"><h2>Følg opp observasjonen</h2>
 <p>${link("https://www.riksrevisjonen.no/sok/?q=" + encodeURIComponent(name || f.name.split(" · ")[0]), "Søk hos Riksrevisjonen")} · ${link("https://einnsyn.no/", "eInnsyn")}</p><p class="hint">Sjekk tidligere undersøkelser. Manglende søkeresultater betyr ikke at saken er ny.</p>
 <details id="avDraft"><summary>Lag innsynsforespørsel</summary><p>${esc(via)}</p><p>${contact ? link("https://virksomhet.brreg.no/nb/oppslag/enheter/" + contact[0], contact[1]) + " · " + esc(contact[2]) : esc(name || "Mottaker må avklares")}</p>
 <textarea aria-label="Innsynsforespørsel" rows="13" id="avLetter">${esc(doc)}</textarea>
 <div class="line"><div><button id="avCopy">Kopier tekst</button> <button id="avText">Lagre som tekst ↓</button></div><span id="avState" role="status">Ingen forespørsel sendes. Endringer lagres ikke.</span></div></details></div>`;
  }

  function ledgerLinks(k, y) {
    const r = data.entities[k].years[y];
    if (!r?.posts) return "";
    return `<details><summary>Poster og konsulentkontoer · ${y}</summary><p class="hint">Løpende kroner. En post kan omfatte flere virksomheter. Konsulentbeløpene inngår i samme drift.</p>${table(
      ["Post", "Drift for virksomheten"],
      Object.entries(r.posts)
        .sort((a, b) => b[1] - a[1])
        .map(([p, v]) => [p === "0" ? "Uten post" : post(p, y), money(v)]),
    )}${
      r.accounts
        ? table(
            ["Artskonto", "Konsulenter"],
            Object.entries(r.accounts).map(([a, v]) => [a, money(v)]),
          )
        : ""
    }</details>`;
  }
  function output(e) {
    return e.outputs
      ? `<h3>Aktivitet per million driftskroner</h3>${table(
          [
            "Leveranse",
            "Antall 2024",
            "Antall 2025",
            "Per mill. 2024",
            "Per mill. 2025",
            "Endring",
          ],
          e.outputs.map((m) => [
            link(m.src, m.name) + " (" + esc(m.unit) + ")",
            number(m.x, 2),
            number(m.z, 2),
            number((m.x * 1e6) / e.years[2024].real, 3),
            number((m.z * 1e6) / e.years[2025].real, 3),
            pct(m.change),
          ]),
        )}<p class="hint">Volum delt på hele virksomhetens drift i 2025-kroner. Dette er en aktivitetsindikator. Kostnaden for én leveranse er ikke isolert.</p>`
      : "";
  }
  function history(e, start, last) {
    return table(
      [
        "År",
        "Drift, løpende",
        "Drift, 2025-kr",
        "Desember",
        "Konsulenter",
        "Andel",
        "Årsverk",
      ],
      Object.entries(e.years)
        .filter(([y]) => y >= start && y <= last)
        .map(([y, r]) => [
          r.basis === "cash"
            ? link(data.sources[y].url, y + (+y === data.latest ? "*" : ""))
            : y + " SRS",
          money(r.nominal),
          money(r.real),
          valPct(r.dec),
          money(r.consult),
          valPct(r.share),
          number(r.staff, 0),
        ]),
    );
  }
  const valPct = (n) => (n == null ? "–" : fmt(n, 2) + " %");
  function evidence(f) {
    const y = f.year,
      k = f.key,
      e = data.entities[k];
    if (f.kind === "step") {
      const rows = f.budget.map((v, i) => {
        const year = y - 5 + i,
          rec = db.posts[k][year];
        return [
          year,
          link(db.sources[year + ".pdf"], money(rec.b)),
          money(v),
          link(db.sources["inputs/" + year + ".html"], money(rec.r)),
          money((rec.r * 100) / cpi(year)),
        ];
      });
      return `<h3>Post ${post(k, y)}</h3>${table(["År", "Saldert", "Saldert, 2025-kr", "Regnskap", "Regnskap, 2025-kr"], rows)}<p>Medianen for de tre første årene er referansen. Bare vedtatt budsjett brukes i testen. Samme navn og kode garanterer ikke uendret innhold.</p>`;
    }
    if (f.kind === "peer") return peers(k);
    const r = e.years[y];
    return `${f.kind === "dec" ? `<p>Robust z-skår <b>${number(f.z, 2)}</b> · Median absoluttavvik ${number(f.mad, 2)} prosentpoeng. Fem historiske desembermåneder er et lite utvalg.</p>` : ""}
 ${["dec", "current"].includes(f.kind) ? monthChart(e, y) : ""}
 ${f.kind === "current" ? `<p>Januar–${months[f.months - 1]} i begge år. Vekst ${pct(e.latest.growth)}. Perioden er foreløpig. År etter 2025 er justert med anslått KPI.</p>` : history(e, y - (f.kind === "dec" ? 5 : f.kind === "consult" ? 2 : 1), y)}
 ${f.kind === "output" ? output(e) : ""}
 ${gap(f) ? `<p>${esc(results[k].task)}. Forslag til målepunkt · ${esc(results[k].missing || "Feilandel, fristbrudd eller ventetid")}</p>` : ""}
 ${ledgerLinks(k, y)}<div class="avNav">${jump("etat/" + k, "Hele tidsserien →")}<a href="#resultater/${k}/2024/2025">Resultater og kilder →</a>${r.months ? link(data.sources[y].url, "DFØ " + y) : link("https://statsregnskapet.dfo.no/last-ned", "DFØ · SRS")}</div>`;
  }
  function observation(f) {
    const [title, amount, method, why] = rules[f.kind];
    const delta = f.actual - f.reference;
    return `<div class="line">${jump("", "← Oversikten")}<small>${f.id} · ${status(f)}</small></div>
 <section class="box"><small>${title} · ${yearsOf(f)}</small><h2>${esc(f.name)}</h2>
 ${tiles(stat("Referanse", val(f.reference, f.unit)), stat("Observert", val(f.actual, f.unit), "Differanse " + (delta > 0 ? "+" : "") + val(delta, f.unit === "%" && f.kind !== "output" ? "pp" : f.unit)), stat(amount, money(f.amount), ["current", "step", "output"].includes(f.kind) ? "2025-kroner" : "Løpende kroner"))}
 <p>${method}</p><div class="avCaution"><b>Andre forklaringer</b> · ${why}</div>
 ${evidence(f)}${traceView.related(data, f.key, "sak")}<p class="hint">Det er ikke beregnet noen innsparingsmulighet. ${jump("metode", "Vurder datakvaliteten")}</p></section>${archive(f)}`;
  }
  const months =
    "januar februar mars april mai juni juli august september oktober november desember".split(
      " ",
    );
  function related(k) {
    const flags = data.findings.filter((f) => f.key === k);
    return flags.length
      ? `<h3>Observasjoner</h3><div class="avNav">${flags.map((f) => jump("sak/" + f.id, rules[f.kind][0] + " · " + f.year)).join("")}</div>`
      : '<p class="hint">Ingen treff på gjennomførte kontroller. Ikke alle kontrollene kan utføres på alle enheter.</p>';
  }
  function agency(k) {
    if (!Object.hasOwn(data.entities, k)) k = "889640782";
    const e = data.entities[k],
      y = e.years[2025],
      s = y?.season,
      latest = e.latest;
    return `<section class="box"><div class="line"><h2>Drift og aktivitet</h2>${input("avEntity", "Virksomhet", opts(data.entities), k)}</div>
 <h3>${esc(e.name)}</h3><p>${esc(results[k].task)}.</p>
 ${tiles(stat("Reell vekst 2024–25", pct(e.growth)), stat("Desemberandel 2025", valPct(y?.dec), s ? "Historisk median " + valPct(s.ref) : "Ingen stabil femårsreferanse"), stat("Konsulenter 2025", money(y?.consult), valPct(y?.share)))}
 ${e.warning ? `<p class="avCaution">${esc(e.warning)} ${link(e.warningUrl, "Kilde")} Utelatt fra delårsvarsler.</p>` : ""}
 <div class="line"><small>Org.nr. ${k} · ${e.measures == null ? "Mangler sammenlignbar drift i 2024–25" : e.measures + " sammenlignbare resultatmål"}</small><button id="avSeries" data-entity="${k}">Grunnlag som JSON ↓</button></div>
 ${traceView.related(data, k, "etat")}
 ${related(k)}
 ${history(e, 2016, data.latest)}
 <p class="hint">* Januar–${months[data.sources[data.latest].months - 1]} ${data.latest}. Foreløpig med anslått KPI. Årsverk fra bemanningspanelet. SRS er periodisert. Øvrige år er kontantregnskap. Manglende tall vises med –.</p>
 ${latest ? `<p>Samme måneder i ${data.latest - 1} og ${data.latest} · ${money(latest.previous)} → ${money(latest.current)} i 2025-kroner (${pct(latest.growth)}).</p>` : ""}
 ${monthChart(e, e.years[data.latest] ? data.latest : 2025)}
 ${output(e)}
 ${Object.keys(e.years)
   .reverse()
   .map((y) => ledgerLinks(k, y))
   .join("")}
 <div class="avNav"><a href="#resultater/${k}/2024/2025">Alle resultatmål →</a><a href="#bemanning/${k}/2024/2025">Lønn og bemanning →</a></div></section>`;
  }
  function peers(k) {
    const t = data.towns[k],
      current = t.series[2025],
      front = data.towns[t.frontier],
      best = front?.series[2025]?.realDay;
    if (!t.peers)
      return "<p>For få sammenlignbare kommuner eller ufullstendige opplysninger. Ingen referanse beregnes.</p>";
    const rows = [k, ...t.peers].map((id) => {
      const v = data.towns[id],
        r = v.series[2025];
      return [
        jump("kommune/" + id, v.name) + (t.quality.includes(id) ? " *" : ""),
        number(r.realDay, 0),
        number(r.days, 0),
        number(r.pop, 0),
        valPct(r.old),
        valPct(r.short),
        number(r.doctor, 2),
        valPct(r.exam),
      ];
    });
    return `${tiles(stat("Kroner per døgn", number(current.realDay, 0), esc(t.name) + " · 2025"), stat("Median, " + t.peers.length + " kommuner", number(t.median, 0), "95 % intervall " + t.ci.map((x) => number(x, 0)).join("–")), stat("Avvik fra median", pct(change(t.median, current.realDay)), "Samme funksjon, 2025"))}
 <p>${front ? `Laveste døgnutgift blant ${t.quality.length} referanser med minst like høy legedekning og andel vurdert av lege er ${number(best, 0)} kr i ${jump("kommune/" + t.frontier, front.name)}. ${esc(t.name)} ligger ${pct(change(best, current.realDay))} fra denne referansen.` : "Færre enn tre referanser har minst like høye verdier på begge oppfølgingsmålene. Ingen nedre kostnadsreferanse vises."}</p>
 <details><summary>Vis sammenligningskommuner og utvalg</summary><p>De nærmeste etter innbyggertall, andel over 79 år, oppholdsdøgn og andel korttidsdøgn. * angir minst like høye verdier på de to siste målene. Intervall for medianen er beregnet med 1 000 nye utvalg med tilbakelegging.</p>
 ${table(["Kommune", "Kr/døgn", "Døgn", "Innbyggere", "80+", "Korttid", "Legetimer/uke", "Vurdert av lege"], rows)}</details>
 <p class="hint">Legetimer er per beboer. Legevurdering gjelder langtidsbeboere siste år. Dette er to mål på oppfølging. Forskjeller i pleiebehov, geografi og kvalitet gjenstår.</p>`;
  }
  function town(k) {
    if (!Object.hasOwn(data.towns, k)) k = "1506";
    const t = data.towns[k],
      entries = Object.entries(t.series);
    return `<section class="box"><div class="line"><h2>Hva koster et institusjonsdøgn?</h2>${input("avTown", "Kommune", opts(data.towns), k)}</div>
 <p>${esc(t.name)} · Brutto driftsutgift på funksjon 253 per oppholdsdøgn. Lokaler på funksjon 261 er holdt utenfor.</p>${peers(k)}
 <p><a href="analyse/index.html#kommune/${k}">Se effektivitetsfronten for ${esc(t.name)} →</a></p>
 ${traceView.related(data, k, "kommune")}
 ${related(k)}<h3>Utvikling i 2025-kroner</h3>
 ${
   entries.length
     ? table(
         [
           "År",
           "Kommunenr.",
           "Brutto, løpende",
           "Døgn",
           "Kr/døgn, faste",
           "Legetimer/uke",
           "Vurdert av lege",
         ],
         entries.map(([y, r]) => [
           y,
           r.code,
           money(r.cost),
           number(r.days, 0),
           number(r.realDay, 0),
           number(r.doctor, 2),
           valPct(r.exam),
         ]),
       )
     : "Ingen sammenlignbare tall."
 }
 <div class="avNav"><a href="#kommuner/${k}/2024/2025/${t.peers?.[0] || "0301"}/12292_37/all">Detaljer i kommuneanalysen →</a>${["12367", "12292", "12209", "12293", "11805"].map(sources).join(" ")}</div></section>`;
  }

  function tests() {
    const evidence = (t) =>
      t.discovery?.q <= 0.05 &&
      t.validation?.q <= 0.05 &&
      t.discovery.rho * t.validation.rho > 0;
    return `<div class="box"><h2>Henger utgiftsvekst sammen med endrede tjenester?</h2><p>${data.tests.filter(evidence).length} av ${data.tests.length} sammenhenger består begge periodene med samme fortegn og korrigert p-verdi ≤ 0,05. Ingen tydelige utslag betyr ikke at tiltakene er uten effekt.</p>
 <p class="hint">Reell vekst i brutto driftsutgifter eller lønnsutgifter per innbygger mot endring i tjenestemålet. Positivt tall betyr at de to øker sammen. Høyere andel uten fast lege er uønsket. Åpne en rad for detaljer.</p>
 ${data.tests
   .map(
     (
       t,
     ) => `<details class="avTest"><summary>${t.wages ? "Lønn" : "Drift"} · ${esc(t.area)} · ${esc(t.label)}<span>${number(t.discovery?.rho, 3)} → ${number(t.validation?.rho, 3)} ${evidence(t) ? "· gjentatt" : "· ubekreftet"}</span></summary>
 ${table(
   [
     "Utvalg",
     "Kommuner",
     "Korrelasjon",
     "95 % intervall",
     "p-verdi",
     "Korrigert p",
     "Uten små kommuner",
   ],
   ["discovery", "validation"].map((s, i) => {
     const r = t[s];
     return [
       i ? "Kontroll 2024–25" : "Søk 2022–23",
       t[s + "N"],
       number(r?.rho, 3),
       r ? r.ci.map((x) => number(x, 3)).join(" til ") : "–",
       number(r?.p, 4),
       number(r?.q, 4),
       number(r?.sensitivity, 3),
     ];
   }),
 )}
 <p>${sources(t.field.length === 3 ? "12367" : "12362")} · ${sources(t.table)} · ${sources("11805")} · ${esc(t.key)}</p></details>`,
   )
   .join("")}
 <p>Rangkorrelasjon innen størrelsesgrupper, med 5 000 omstokkinger og korreksjon for ${data.tests.length} hypoteser per periode. Siste kolonne utelater kommuner med færre enn 5 000 innbyggere. Periodene er ulike, men mange kommuner går igjen. Tallene påviser ingen årsakseffekt. ${jump("metode", "Detaljer om metode")}</p></div>`;
  }
  function methods() {
    const c = data.coverage;
    const blind = data.findings.filter((f) => f.kind === "gap");
    return `<section class="box"><h2>Hva dekker analysen?</h2>
 ${tiles(stat("Årsbeløp avstemt", c.matched, "Kontantregnskap fra 2016"), stat("Desembertest 2025", c.dec2025, "Seks hele, stabile år"), stat("Drift i begge år", c.pairs, "Av " + c.active + " i 2025"))}
 <p>${jump("liste/gap", blind.length + " virksomheter")} med sammenlignbar drift mangler resultatserie for 2024–2025. De førte til sammen ${money(blind.reduce((n, f) => n + f.amount, 0))} i drift i 2025. Dette er omfanget av regnskapene som er berørt, ikke et anslag på sløsing. Hver virksomhet telles én gang. Kontantutgifter og periodiserte kostnader er ulike regnskapsmål.</p>
 <p>Prosjektets utvalg omfatter ${Object.keys(data.entities).length} nåværende og historiske statlige virksomheter. Ingen summering av statlige bevilgninger med utgifter i kommuner. Separate overføringsposter er utenfor statlig drift. Interne kjøp kan ikke fullstendig elimineres.</p>
 <h3>Kontroller</h3>${Object.entries(rules)
   .map(
     ([k, r]) =>
       `<details><summary>${r[0]}</summary><p>${r[2]} ${r[3]}</p>${jump("liste/" + k, "Se treff")}</details>`,
   )
   .join("")}
 <h3>Utvalg og usikkerhet</h3>
 <p>Desember, konsulenter og delår krever sammenhengende kontantregnskap, identisk virksomhetsnavn og alle relevante månedssummer ≥ 0. Robust z = 0,67449 × avvik / median absoluttavvik. Ved null spredning gis ingen z-skår. Tersklene er valgte kontrollregler, ikke statistiske bevis. Konto 400–469 og 500–799 på driftsposter inngår. Pensjonskassen avgrenses til 2470.</p>
 <p>Kommuner sammenlignes med inntil 15 naboer i tallgrunnlaget, minst fem. Maksimale forskjeller er faktor 2,83 for befolkning og døgn, tre prosentpoeng for 80+ og 15 for korttidsandel. Laveste observerte døgnutgift er kun en lokal referanse. Seriebrudd ved delinger og sammenslåinger følger kommuneanalysen.</p>
 <p>Hypoteser testes på rangene til vekst og endring etter sentrering i fire størrelsesgrupper med grenser på 5 000, 20 000 og 50 000 innbyggere. Benjamini–Yekutieli justerer for flere tester. Det vises et tilnærmet intervall fra 1 000 bootstrap-utvalg. Ulikt behov, regionale sjokk og forsinkede effekter kan påvirke sammenhenger.</p>
 <h3>Kilderegister · ${data.version}</h3>
 <p>Endret ${data.updated} · Versjon ${data.schema} · Siste regnskapsperiode ${data.sources[data.latest].months}/${data.latest}. År etter 2025 er foreløpige med anslått KPI. Resultater, KOSTRA og budsjetter er daterte uttrekk. Beløp i innsynsutkast er avrundet.</p>
 ${table(
   ["Kilde", "Måneder", "SHA-256 · første 16 tegn"],
   Object.values(data.sources).map((s) => [
     link(s.url, "DFØ " + s.year),
     s.months,
     s.sha256.slice(0, 16),
   ]),
 )}
 <p>${link("https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/METODE.md", "Metode, beregninger og begrensninger")} · ${link("https://data.brreg.no/enhetsregisteret/api/dokumentasjon/no/index.html", "Kontaktopplysninger fra Enhetsregisteret")}</p><button id="avManifest">Last ned kilderegister ↓</button></section>`;
  }
  function save(name, value, type = "application/json") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [typeof value === "string" ? value : JSON.stringify(value, null, 2)],
        { type },
      ),
    );
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  async function render() {
    const [, tab, id] = location.hash.split("/");
    const f = tab === "sak" && data.findings.find((x) => x.id === id);
    selection = f || null;
    const root = $("audit");
    let body;
    if (Object.hasOwn(traceView.tabs, tab)) {
      root.innerHTML = shell(
        tab,
        '<div id="traceArea">Åpner kildegrunnlaget …</div>',
      );
      return traceView.show(data, save, tab, id, location.hash);
    }
    if (f) body = observation(f);
    else if (tab === "kommune") body = town(id);
    else if (tab === "etat") body = agency(id);
    else if (tab === "tester") body = tests();
    else if (tab === "metode") body = methods();
    else body = overview(tab === "liste" ? id : null);
    root.innerHTML = shell(Object.hasOwn(tabs, tab) ? tab : "", body);
    if ($("avRows")) listing();
  }
  async function go() {
    if (!loading) loading = decode("auditData");
    try {
      data = await loading;
      if (location.hash.split("/")[0] === "#revisjon") await render();
    } catch (e) {
      console.error(e);
      $("audit").textContent =
        "Kunne ikke åpne revisjonsdata. Last siden på nytt.";
    }
  }
  function init(t, r) {
    table = t;
    results = r;
    $("auditTab").onclick = () => (location.hash = route());
    const root = $("audit");
    root.oninput = (e) => {
      if (e.target.id === "avFind") {
        query = e.target.value;
        limit = 40;
        listing();
      }
    };
    root.onchange = (e) => {
      const { id, value } = e.target;
      if (id === "avEntity" || id === "avTown") {
        location.hash = route((id === "avTown" ? "kommune/" : "etat/") + value);
        return;
      }
      if (!["avSort", "avKind", "avYear"].includes(id)) return;
      category = $("avKind").value;
      order = $("avSort").value;
      period = $("avYear").value;
      limit = 40;
      listing();
    };
    root.onclick = async (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      const { id, dataset: d } = button;
      if (d.filter) {
        category = category === d.filter ? "" : d.filter;
        period = query = "";
        limit = 40;
        $("avKind").value = category;
        $("avYear").value = $("avFind").value = "";
        listing();
        $("avList").scrollIntoView();
      }
      if (d.avpost) detail(+d.avpost, true, +d.avy);
      if (id === "avMore") {
        limit += 60;
        listing();
      }
      if (id === "avCopy") {
        try {
          await navigator.clipboard.writeText($("avLetter").value);
          $("avState").textContent = "Kopiert";
        } catch {
          $("avLetter").select();
          $("avState").textContent = "Teksten er markert. Velg Kopier.";
        }
      }
      if (id === "avText")
        save(
          selection.id + ".txt",
          $("avLetter").value,
          "text/plain;charset=utf-8",
        );
      if (id === "avSeries")
        save("virksomhet-" + d.entity + ".json", {
          version: data.version,
          org: d.entity,
          accounts: data.entities[d.entity],
          results: results[d.entity],
          sources: data.sources,
        });
      if (id === "avManifest")
        save("kilder.json", {
          version: data.version,
          updated: data.updated,
          code: data.code,
          files: data.inputs,
          ledger: data.sources,
        });
      if (id === "avJson")
        save("observasjoner.json", {
          version: data.version,
          controls: rules,
          sources: data.sources,
          observations: shown,
        });
      if (id === "avCsv")
        download("observasjoner", [
          [
            "ID",
            "Type",
            "Navn",
            "Nøkkel",
            "År",
            "Referanse",
            "Observert",
            "Enhet",
            "Beløp",
            "Beløpstype",
            "Evidens",
            "Versjon",
            "Lenke",
          ],
          ...shown.map((f) => [
            f.id,
            rules[f.kind][0],
            f.name,
            f.key,
            f.year,
            f.reference,
            f.actual,
            f.unit,
            f.amount,
            rules[f.kind][1],
            status(f),
            data.version,
            "https://komheim.github.io/Statsbudsjett-sammenligning/" +
              route("sak/" + f.id),
          ]),
        ]);
    };
  }
  return { go, init };
})();
