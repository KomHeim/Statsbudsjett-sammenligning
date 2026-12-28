"use strict";
const checkTabs = {
  20: "Kostnad og tjeneste",
  21: "Statistiske avvik",
  22: "Effektivitet",
  23: "Mål og rapporter",
  24: "Ventetider",
  25: "Leverandører",
  26: "Hypoteser",
  27: "Norden",
  28: "Budsjettbaner",
};
let checkPromise;
function checkShell() {
  return (
    hero(
      "Hva bør undersøkes?",
      "Velg en analyse og åpne en rad for tallgrunnlag og oppfølging. Rangeringene er utgangspunkt for undersøkelser. De dokumenterer ikke sløsing.",
      "Ressursbruk og resultater",
    ) + '<div id="checks" aria-live="polite">Laster analyser …</div>'
  );
}
async function bindChecks() {
  const host = $("checks");
  if (!host) return;
  checkPromise ??= new Response(
    new Blob([Uint8Array.from(atob(window.checkData), (v) => v.charCodeAt(0))])
      .stream()
      .pipeThrough(new DecompressionStream("gzip")),
  ).json();
  const data = await checkPromise;
  if (host !== $("checks")) return;
  let [, tab, kind, year, search] = location.hash.slice(1).split("/");
  if (!Object.hasOwn(checkTabs, tab)) tab = "21";
  let term = "";
  try {
    term = decodeURIComponent(search || "");
  } catch {}
  const path = (t, k = "", y = "", q = "") =>
    ["#sjekk", t, k, y, encodeURIComponent(q)].join("/");
  const tabs = `<nav class="checkTabs" aria-label="Analyse">${entries(checkTabs)
    .map(
      ([id, title]) =>
        `<a href="${path(id)}" aria-current="${id === tab ? "page" : "false"}">${title}</a>`,
    )
    .join("")}</nav>`;
  const methodLink = link(
    "https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/KONTROLL.md",
    "Metode og forbehold ↗",
  );
  host.innerHTML =
    tabs +
    (tab === "21"
      ? cards([
          [
            "Uvanlig enhetsvekst",
            data.local["2025-12292_37"].filter((r) => r[6] >= 3.5).length,
            "Institusjon · 2025",
            path(21, "signal", "2025"),
          ],
          [
            "Økt drift, færre døgn",
            data.local["2025-12292_37"].filter(
              (r) => r[2] > r[1] && r[4] < r[3],
            ).length,
            "Kommuner · 2025",
            path(21, "opposite", "2025"),
          ],
          [
            "Tre år over median",
            data.peers.filter(
              (r) => r[3] != null && r[6].every((x) => x != null && x > 0),
            ).length,
            "Med modell · 2023–25",
            path(22, "persistent"),
          ],
          [
            "Uten tjenestemål",
            data.state["2025"].filter(
              (r) =>
                !data.perf.some(
                  (p) => p[0] === r[0] && (p[9] || "2025") === "2025",
                ),
            ).length,
            "I utvalget · 2025",
            path(21, "gap", "2025"),
          ],
        ])
      : "") +
    '<div id="checkBody"></div>' +
    menu(
      methodLink,
      link("#historikk", "Tjenester over tid"),
      link("#kontroll", "Tidligere observasjoner"),
    );
  const body = $("checkBody");
  function choose(options) {
    if (!Object.hasOwn(options, kind)) kind = Object.keys(options)[0];
    return select("checkKind", entries(options), kind, "Utvalg");
  }
  function period(years) {
    if (!years.includes(year)) year = years[0];
    return select(
      "checkYear",
      years.map((y) => [y, +y - 1 + "–" + y]),
      year,
      "Årspar",
    );
  }
  function request(name, obs) {
    const question = `Hei!\n\nJeg ber om innsyn i eksisterende dokumenter hos ${name} som kan belyse følgende observasjon fra offentlige tall for ${year - 1}–${year}.\n\n${obs}\n\nJeg ber særlig om relevante regnskapsuttrekk, oversikter over årsverk, tjenestevolum og eventuell dokumentasjon av endrede oppgaver, rapporteringspraksis eller organisering. Jeg ønsker aggregerte tall uten personopplysninger, gjerne i regnearkformat.\n\nMed vennlig hilsen`;
    return `<details><summary>Innsynsutkast</summary><textarea aria-label="Innsynsutkast" readonly rows="9">${esc(question)}</textarea><button type="button" class="copyRequest">Kopier tekst</button></details>`;
  }
  function grid(note, controls, heads, records, extra = "") {
    let limit = 30;
    body.innerHTML =
      menu(
        controls,
        '<label>Søk i utvalget<input type="search" id="checkQuery" placeholder="Søk etter navn eller tema"></label>',
      ) +
      panel(
        checkTabs[tab],
        tip(note) + extra + '<div id="checkRows"></div>',
        menu(downloads()),
      );
    const q = $("checkQuery");
    q.value = term;
    function draw() {
      const filtered = records.filter((r) =>
        r.match.toLowerCase().includes(q.value.toLowerCase().trim()),
      );
      exportData = filtered.map((r) => ({
        analyse: checkTabs[tab],
        utvalg: kind,
        til_år: year || "",
        ...r.raw,
      }));
      const zone = $("checkRows");
      zone.innerHTML =
        tip(fmt(filtered.length, 0) + " treff · eksport omfatter alle treff") +
        table(
          heads,
          filtered
            .slice(0, limit)
            .map((r) => [
              `<details><summary>${esc(r.name)}</summary><div class="checkDetail">${r.detail()}</div></details>`,
              ...r.cells,
            ]),
        ) +
        (limit < filtered.length
          ? '<button id="checkMore">Vis flere</button>'
          : "");
      if ($("checkMore"))
        $("checkMore").onclick = () => {
          limit += 60;
          draw();
        };
    }
    draw();
    q.oninput = () => {
      limit = 30;
      draw();
      history.replaceState(null, "", path(tab, kind, year, q.value));
    };
    if ($("checkMore")) $("checkMore").type = "button";
    for (const id of ["checkKind", "checkYear"])
      if ($(id))
        $(id).onchange = () =>
          (location.hash = path(
            tab,
            $("checkKind")?.value,
            $("checkYear")?.value,
            q.value,
          ));
    body
      .querySelectorAll("[data-save]")
      .forEach((b) => (b.onclick = () => save(b.dataset.save)));
    body.onclick = async (e) => {
      if (e.target.classList.contains("copyRequest")) {
        const field = e.target.previousElementSibling;
        field.select();
        try {
          await navigator.clipboard.writeText(field.value);
          e.target.textContent = "Kopiert";
        } catch {
          e.target.textContent = "Teksten er markert";
        }
      }
    };
  }
  const row = (name, cells, raw, detail, score = 0) => ({
    name,
    cells,
    raw,
    detail,
    score,
    match: name + " " + Object.values(raw).join(" "),
  });
  const sort = (rows) =>
    rows.sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity));
  const num = (x) => fmt(x, 2);
  const signal = (z) =>
    z == null
      ? "–"
      : Math.abs(z) >= 3.5
        ? `<b class="flag">${num(z)} · signal</b>`
        : num(z);
  const nameOf = (k) => D.entities[k]?.name || D.towns[k]?.name || k;
  if (tab === "20" || tab === "21") {
    const ctrl = choose(
      tab === "20"
        ? {
            day: "Institusjon · døgn",
            home: "Hjemmetjenester · brukere",
            result: "Statlige tjenestemål",
          }
        : {
            day: "Vekst i kostnad per døgn",
            signal: "Uvanlig høy vekst per døgn",
            home: "Økt kostnad per bruker",
            opposite: "Økt drift og færre døgn",
            fall: "Størst fall i oppholdsdøgn",
            gain: "Lavere kostnad per døgn",
            state: "Statlig realvekst",
            lead: "Økt ledertetthet",
            consult: "Størst konsulentandel",
            gap: "Drift uten sammenlignbart tjenestemål",
          },
    );
    const id = kind === "home" ? "12292_9" : "12292_37",
      local = ["day", "home", "gain", "fall", "opposite", "signal"].includes(
        kind,
      );
    const years = local
      ? Object.keys(data.local)
          .filter((k) => k.endsWith(id))
          .map((k) => k.slice(0, 4))
      : Object.keys(data.state);
    const controls = ctrl + period(years.sort().reverse());
    const perf = data.perf.filter((r) => (r[9] || "2025") === year);
    if (kind === "result") {
      const list = perf.map(([k, a, b, label, x, y, unit, type, url]) =>
        row(
          nameOf(k),
          [esc(label), num(x), num(y), esc(unit), delta(change(a, b))],
          {
            org: k,
            virksomhet: nameOf(k),
            mål: label,
            fra: x,
            til: y,
            enhet: unit,
            drift_før: a,
            drift_etter: b,
            kilde: url,
          },
          () =>
            tip(prettyKr(a) + " → " + prettyKr(b) + " i 2025-kroner.") +
            menu(agency(k), link(url, "Kilde ↗"), historyLink(k)),
          change(a, b),
        ),
      );
      return grid(
        "Virksomhetens samlede driftsutgifter i 2025-kroner. Flere mål kan gjelde samme utgift. Før 2025 dekker utvalget bare serier fra DBH, Statsforvalteren og Stortinget.",
        controls,
        ["Virksomhet", "Mål", year - 1, year, "Enhet", "Realvekst"],
        sort(list),
      );
    }
    const note =
      "Robust z viser hvor uvanlig veksten er i årets utvalg. Absoluttverdi fra 3,5 markeres. Forskjeller i behov, organisering og registrering kan forklare utslag.";
    if (local) {
      const home = kind === "home",
        unit = home ? "bruker" : "døgn";
      const list = data.local[year + "-" + id]
        .filter((r) => kind !== "opposite" || (r[2] > r[1] && r[4] < r[3]))
        .filter((r) => kind !== "signal" || r[6] >= 3.5)
        .map(([k, a, b, x, y, g, z]) => {
          const meta = data.context[k],
            context = [
              "Innbyggere",
              "80 år og eldre",
              "KS-årsverk uten vikarer",
              "Innleide sykepleiere · 2025-kr",
              "Legevurdering siste år (%)",
              "Legetimer per uke per beboer",
              "Omfattende bistandsbehov · brukere",
              "Tildelte timer per uke i snitt",
            ].flatMap((title, i) => {
              if (
                (i >= 4 && (home ? i < 6 : i >= 6)) ||
                (meta[year - 1][i] == null && meta[year][i] == null)
              )
                return [];
              return [[title, meta[year - 1][i], meta[year][i]]];
            });
          const vol = change(x, y),
            growth = change(a, b),
            name = nameOf(k),
            obs = `Driften gikk fra ${prettyKr(a)} til ${prettyKr(b)} i faste 2025-kroner. ${home ? "Brukere av hjemmetjenester" : "Oppholdsdøgn i institusjon"} gikk fra ${num(x)} til ${num(y)}. Kostnad per ${unit} gikk fra ${prettyKr(a / x)} til ${prettyKr(b / y)}.`;
          return row(
            name,
            [delta(growth), delta(vol), money(b - a), delta(g), signal(z)],
            {
              kommune: name,
              kode: k,
              drift_før: a,
              drift_etter: b,
              volum_før: x,
              volum_etter: y,
              kontrolltall: context,
              enhetsvekst: g,
              z,
            },
            () =>
              tip(obs) +
              table(
                ["Kontrolltall", year - 1, year],
                context.map(([t, x, y]) => [t, num(x), num(y)]),
              ) +
              tip(
                "Befolkning, KS-årsverk og innleie har bredere avgrensning enn den valgte tjenesten.",
              ) +
              tip(
                home
                  ? "Undersøk tildelte timer og endret bistandsbehov."
                  : "Undersøk andel korttidsopphold, pleiebehov og bemanning.",
              ) +
              menu(
                link(
                  `#historikk/ssb/${k}/${id}/${year - 1}/${year}`,
                  "Årstall og kilde",
                ),
                link(
                  `#historikk/ssb/${k}/${home ? "12292_24" : "12293_2"}`,
                  home ? "Omfattende behov" : "Legevurdering",
                ),
                home
                  ? link("#historikk/ssb/" + k + "/12292_13", "Tildelte timer")
                  : lab("kommune/" + k, "Sammenligning"),
                municipal(k),
              ) +
              request(name + " kommune", obs),
            kind === "fall" ? -vol : kind === "gain" ? -g : g,
          );
        });
      return grid(
        (home
          ? "Driftsutgift per registrert bruker. 2023–2024 utgår ved ny funksjonsdeling."
          : "Funksjon 253 delt på oppholdsdøgn. Lavere kostnad kan også skyldes redusert bemanning.") +
          " 2018–2019 utgår ved registreringsbrudd. " +
          note,
        controls,
        [
          "Kommune",
          "Realvekst",
          home ? "Brukere" : "Døgn",
          "Endring i kr",
          "Kr per " + unit + " · vekst",
          "Robust z",
        ],
        sort(list),
      );
    }
    const measured = new Set(perf.map((r) => r[0]));
    const list = data.state[year].flatMap(([k, a, b, x, y, g, z, consult]) => {
      const name = nameOf(k),
        lead = x == null || y == null ? null : y - x;
      if (
        (kind === "gap" && measured.has(k)) ||
        (kind === "lead" && lead == null) ||
        (kind === "consult" && consult == null)
      )
        return [];
      const obs = `Samlet drift i 2025-kroner gikk fra ${prettyKr(a)} til ${prettyKr(b)}. Ledere per 100 avtalte årsverk gikk fra ${num(x)} til ${num(y)}. Konsulentandel i ${year} var ${pct(consult)}.`;
      return [
        row(
          name,
          [money(b), delta(g), signal(z), num(lead), pct(consult)],
          {
            virksomhet: name,
            org: k,
            før: a,
            etter: b,
            vekst: g,
            z,
            ledere_før: x,
            ledere_etter: y,
            konsulentandel: consult,
          },
          () =>
            tip(obs) +
            menu(
              agency(k),
              link(path(23, "", year, name), "Dokumenter"),
              link(path(20, "result", year, name), "Tjenestemål"),
            ) +
            request(name, obs),
          { lead, consult, gap: b }[kind] ?? g,
        ),
      ];
    });
    return grid(
      "Komplette driftsår på samme regnskapsbasis. Lederendring gjelder antall per 100 avtalte årsverk. Dekningsgap gjelder kun vår samling. " +
        note,
      controls,
      [
        "Virksomhet",
        "Drift",
        "Realvekst",
        "Z · vekst",
        "Lederendring",
        "Konsulentandel",
      ],
      sort(list),
    );
  }
  if (tab === "22") {
    const controls = choose({
      all: "Alle beregnede",
      persistent: "Over medianen i tre år",
      missing: "Uten estimat",
    });
    const rows = data.peers.flatMap(([k, v, g, r, h, w, hist, n]) => {
      const stable = hist.every((x) => x != null && x > 0);
      if (
        (r == null) !== (kind === "missing") ||
        (kind === "persistent" && !stable)
      )
        return [];
      return [
        row(
          nameOf(k),
          [
            prettyKr(v),
            n,
            pct(r == null ? null : 100 * r),
            money(g),
            stable ? "Ja" : hist.includes(null) ? "–" : "Nei",
          ],
          {
            kommune: nameOf(k),
            kode: k,
            kostnad: v,
            modellgap: g,
            effektivitet: r,
            referanser: w,
            avvik: hist,
          },
          () =>
            tip(
              "Avstand til median i kr per døgn, 2023–2025 · " +
                hist.map(num).join(" / "),
            ) +
            tip(
              "Referansevekter · " +
                (entries(w || {})
                  .map(([i, x]) => municipal(i) + " " + pct(100 * x))
                  .join(", ") || "Mangler"),
            ) +
            menu(
              lab("kommune/" + k, "Modell og følsomhet"),
              link("../api/kommuner/" + k + "/2025.json", "Data ↗"),
            ),
          g,
        ),
      ];
    });
    return grid(
      "Institusjon 2025. Beregnet kostnadsforskjell mot sammenlignbare kommuner med krav til legetimer og legevurdering. Treårstesten bruker minst åtte av samme referansekommuner hvert år. Modellgapet er hypotetisk.",
      controls,
      [
        "Kommune",
        "Kr/døgn",
        "Referanser",
        "Effektivitet",
        "Modellgap",
        "Over median 3 år",
      ],
      sort(rows),
    );
  }

  if (tab === "23") {
    const controls = choose({
      all: "Alle tema",
      both: "Treff i begge",
      gap: "Bare i tildelingsbrev",
    });
    const pages = (url, list) =>
      list.map((i) => link(url + "#page=" + i, "s. " + i)).join(", ") ||
      "Ingen treff";
    const rows = data.docs.flatMap(([k, topic, a, x, b, y]) => {
      if (
        (kind === "both" && !(x.length && y.length)) ||
        (kind === "gap" && (!x.length || y.length))
      )
        return [];
      return [
        row(
          nameOf(k),
          [
            esc(topic),
            x.length,
            y.length,
            x.length && y.length ? "Begge" : x.length ? "Brev" : "Rapport",
          ],
          {
            etat: nameOf(k),
            tema: topic,
            brev: a,
            brevsider: x,
            rapport: b,
            rapportsider: y,
          },
          () =>
            tip("Tildelingsbrev · " + pages(a, x)) +
            tip("Årsrapport · " + pages(b, y)) +
            menu(agency(k), link(a, "Hele brevet"), link(b, "Hele rapporten")),
        ),
      ];
    });
    return grid(
      "Seks etater · 2025. Antall PDF-sider med søkeord. Åpne en rad for sidelenker. Treff viser omtale, ikke måloppnåelse. Manglende treff kan skyldes andre ordvalg eller skannede sider.",
      controls,
      ["Virksomhet", "Tema", "Brev", "Rapport", "Treff"],
      rows,
    );
  }
  if (tab === "24") {
    const { old, new: current, prior, goals, actual } = data.waits;
    const names = [
      "Somatikk",
      "Psykisk helsevern · voksne",
      "Psykisk helsevern · barn og unge",
      "Rusbehandling",
    ];
    const rows = names.map((name, i) =>
      row(
        name,
        [
          goals[i],
          actual[i],
          (actual[i] > goals[i] ? "+" : "") + (actual[i] - goals[i]),
          actual[i] <= goals[i] ? "Innenfor" : "Over mål",
        ],
        {
          fagområde: name,
          mål: goals[i],
          dager: actual[i],
          år: 2025,
          kilde: current,
        },
        () =>
          menu(
            link(current, "Oppdrag og resultat ↗"),
            link(
              "#historikk/npr/9000/" +
                ["517_1", "518_1", "464_3", "520_3"][i] +
                "_ANT_PAS",
              "Pasienttall",
            ),
          ),
      ),
    );
    grid(
      "Gjennomsnitt i kalenderdager frem til påbegynt helsehjelp. Nasjonale årsresultater i 2025 mot oppdragsmål. Kilde · " +
        link(current, "Prop. 1 S (2026–2027) ↗"),
      "",
      ["Fagområde", "Mål", "2025", "Avvik i dager", "Status"],
      rows,
    );
    body.insertAdjacentHTML(
      "beforeend",
      panel(
        "Alle fagområder samlet · dager",
        table(
          ["Region", "2023", "2024", "Endring"],
          ["Sør-Øst", "Vest", "Midt-Norge", "Nord", "Hele landet"].map(
            (n, i) => [
              n,
              prior[i * 2],
              prior[i * 2 + 1],
              prior[i * 2 + 1] - prior[i * 2],
            ],
          ),
        ) +
          tip(
            link(old, "NPR · tabell 5.1 ↗") +
              " · Regiontallene har en annen avgrensning enn fagområdene over. Kvalitetsindikatorene fra NKI er ikke tilkoblet.",
          ),
      ),
    );
    return;
  }
  if (tab === "25") {
    const controls =
      choose({
        all: "Alle kjøpere",
        repeat: "Største leverandør også året før",
        consult: "Med konsulentandel",
      }) +
      select(
        "checkYear",
        ["2025", "2024", "2026"].map((y) => [
          y,
          y === "2026" ? "2026 · delår" : y,
        ]),
        (year = ["2024", "2025", "2026"].includes(year) ? year : "2025"),
        "Kunngjort",
      );
    const rows = data.contracts.flatMap(
      ([k, y, name, n, total, hhi, top, part, repeat, share, list]) => {
        if (
          y !== year ||
          (kind === "repeat" && !repeat) ||
          (kind === "consult" && share == null)
        )
          return [];
        return [
          row(
            name,
            [n, money(total), fmt(hhi, 0), esc(top), pct(part), pct(share)],
            {
              kjøper: name,
              org: k,
              verdi: total,
              hhi,
              størst: top,
              andel: part,
              også_i_fjor: repeat,
              konsulentandel: share,
              kunngjøringer: list,
            },
            () =>
              tip(
                "Største leverandør registrert hos kjøperen i fjor · " +
                  (repeat == null ? "ukjent" : repeat ? "ja" : "nei"),
              ) +
              list
                .map(([id, n, t, v]) =>
                  tip(
                    link(
                      "https://ted.europa.eu/nb/notice/-/detail/" +
                        encodeURIComponent(id),
                      t,
                    ) +
                      " · " +
                      esc(n) +
                      " · " +
                      money(v),
                  ),
                )
                .join("") +
              (D.entities[k] ? menu(agency(k)) : ""),
            hhi,
          ),
        ];
      },
    );
    return grid(
      "Minst tre TED-tildelinger. HHI fra 0 til 10 000 måler konsentrasjon etter kontraktsverdi. Konsulentandel er separat regnskapsført andel av drift. Kontraktene dokumenterer ikke betaling eller kjøp av konsulenttjenester.",
      controls,
      [
        "Kjøper",
        "Antall",
        "Kontrakter",
        "HHI",
        "Største leverandør",
        "Andel",
        "Konsulentandel",
      ],
      sort(rows),
    );
  }
  if (tab === "26") {
    const rows = data.tests.map(([label, area, x, a, b]) => {
      const hit = a.q <= 0.05 && b.q <= 0.05 && a.rho * b.rho > 0;
      return row(
        label,
        [x, num(a.rho), num(b.rho), fmt(b.q, 4), b.n, hit ? "Ja" : "Nei"],
        { mål: label, område: area, driver: x, tidlig: a, sent: b },
        () =>
          table(
            ["Periode", "N", "95 % intervall", "p", "q", "Uten små"],
            [a, b].map((r, i) => [
              i ? "2023–25" : "2020–22",
              r.n,
              r.ci.map(num).join(" til "),
              fmt(r.p, 5),
              fmt(r.q, 5),
              num(r.sensitivity),
            ]),
          ) +
          tip(
            "Gjelder endring i " +
              x.toLowerCase() +
              " per innbygger og endring i måltallet. Behov og omorganisering kan påvirke begge.",
          ),
        Math.abs(b.rho),
      );
    });
    return grid(
      "Samvariasjon i kommuner justert for størrelsesgruppe. Krever samme retning og q ≤ 0,05 i begge perioder etter korreksjon for flere tester. Senere år gir en tidskontroll, ikke bevis på årsak.",
      menu(link("#tester", "Flere tester")),
      [
        "Måltall",
        "Utgift",
        "ρ 2020–22",
        "ρ 2023–25",
        "q siste",
        "N siste",
        "Gjentas",
      ],
      sort(rows),
    );
  }
  if (tab === "27") {
    const names = { NO: "Norge", DK: "Danmark", FI: "Finland", SE: "Sverige" };
    const ctrl = choose({ all: "Alle land", ...names });
    const rows = data.nordic
      .slice()
      .reverse()
      .filter((r) => kind === "all" || r[1] === kind)
      .map(([y, k, x, b, v, p, f, g]) => {
        const no = data.nordic.find((r) => r[0] === y && r[1] === "NO");
        return row(
          names[k],
          [
            y,
            num(x),
            num(b),
            num(v),
            num(v - no[4]),
            num(p),
            esc([f, g].filter(Boolean).join(" / ")) || "–",
          ],
          {
            land: k,
            år: y,
            utskrivninger: x,
            senger: b,
            per_seng: v,
            helse_PPS: p,
            flagg: [f, g],
          },
          () =>
            menu(
              ...["hlth_co_disch2", "hlth_rs_bds1"].map((t) =>
                link(data.sources[t + ".json"][0], t + " ↗"),
              ),
              lab("norden", "Offentlige utgifter"),
            ),
        );
      });
    return grid(
      "Eurostat 2010–2021. Utskrivninger og tilgjengelige sykehussenger per 100 000. Utskrivninger per seng måler aktivitet, påvirket av liggetid og pasienttyngde. Helseutgifter i kjøpekraftsstandard per innbygger er bredere. b = brudd, e = estimat. Kun år med begge aktivitetsserier.",
      ctrl,
      [
        "Land",
        "År",
        "Utskr.",
        "Senger",
        "Utskr./seng",
        "Mot Norge",
        "Helse PPS",
        "Flagg",
      ],
      rows,
    );
  }
  const s = data.scenario;
  const groups = {
    wage: "Lønn",
    consult: "Konsulenter",
    purchase: "Andre kjøp",
    investment: "Investeringer",
    municipal: "Kommuneoverføringer",
    transfer: "Andre overføringer",
  };
  const settings = [
    ["trend", "Årlig realvekst i referansebanen", 0, 5, 0.25, 1],
    ["saving", "Årlig reduksjon mot referanse", 0, 8, 0.25, 1],
    [
      "transition",
      "Omstilling i år én, % av første års brutto",
      0,
      300,
      10,
      100,
    ],
    ["offset", "Bortfall av skatteinntekter, % av brutto", 0, 100, 5, 0],
    ["discount", "Realrente", 0, 8, 0.25, 3],
  ];
  const args = (year || "").split(",");
  const controls = choose(groups);
  body.innerHTML =
    menu(controls, lab("modell", "Kombiner tiltak og prøv 25–800 mrd.")) +
    panel(
      "Ti år i faste 2025-kroner",
      tip(
        "Hypotetisk bane fra regnskapet i 2025. Juster forutsetningene i prosent. Ved reduksjon av ytelser, investeringer og overføringer kreves politiske valg. Uendret kvalitet er ikke forutsatt.",
      ) +
        `<div class="scenarioInputs">${settings.map(([id, label, min, max, step, v], i) => `<label>${label} <output id="out${id}"></output><input type="range" min="${min}" max="${max}" step="${step}" value="${args[i] && Number.isFinite(+args[i]) ? Math.min(max, Math.max(min, +args[i])) : v}" id="${id}"></label>`).join("")}</div><div id="trajectory"></div>`,
      menu(downloads()),
    );
  function calculate() {
    const rates = settings.map(([id]) => {
      const n = +$(id).value;
      $("out" + id).textContent = fmt(n, 2) + " %";
      return n / 100;
    });
    const [growth, rate, setup, tax, interest] = rates,
      base = s.values[kind];
    let sum = 0,
      pv = 0;
    const calc = (i, r) => base * (1 + growth) ** i * (1 - (1 - r) ** i);
    exportData = Array.from({ length: 10 }, (_, i) => {
      const t = i + 1,
        ref = base * (1 + growth) ** t,
        br = calc(t, rate),
        cost = i ? 0 : br * setup,
        net = br * (1 - tax) - cost;
      sum += net;
      pv += net / (1 + interest) ** t;
      return {
        år: s.year + t,
        område: groups[kind],
        referanse: ref,
        alternativ: ref - br,
        brutto: br,
        omstilling: cost,
        skattetap: br * tax,
        netto: net,
        nåverdi: net / (1 + interest) ** t,
        forutsetninger: rates,
      };
    });
    $("trajectory").innerHTML =
      tip(
        "Grunnlag · " +
          link("../api/grunnlag/" + kind + ".json", prettyKr(base)) +
          " · samlet netto " +
          money(sum) +
          " · nåverdi " +
          money(pv),
      ) +
      table(
        [
          "År",
          "Referanse",
          "Alternativ",
          "Brutto",
          "Omstilling",
          "Skattetap",
          "Netto",
        ],
        exportData.map((r) => [
          r.år,
          ...[
            r.referanse,
            r.alternativ,
            r.brutto,
            r.omstilling,
            r.skattetap,
            r.netto,
          ].map(money),
        ]),
      ) +
      tip(
        "Følsomhet i år 10 · med halv og halvannen gang valgt reduksjon blir årlig netto " +
          money(calc(10, rate * 0.5) * (1 - tax)) +
          " og " +
          money(calc(10, rate * 1.5) * (1 - tax)) +
          ". Dette er scenarioer, ikke et sannsynlighetsintervall.",
      );
  }
  function params() {
    return settings.map(([id]) => $(id).value).join(",");
  }
  $("checkKind").onchange = () =>
    (location.hash = path(28, $("checkKind").value, params()));
  for (const [id] of settings)
    $(id).oninput = () => {
      calculate();
      history.replaceState(null, "", path(28, kind, params()));
    };
  body
    .querySelectorAll("[data-save]")
    .forEach((b) => (b.onclick = () => save(b.dataset.save)));
  calculate();
}
