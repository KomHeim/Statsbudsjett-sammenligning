"use strict";
(() => {
  const header = document.getElementById("site"),
    area = header.dataset.section;
  const prefix = area === "base" ? "" : "../";
  window.stageFiles = {};
  const budgets = new Map(),
    yearsList = Array.from({ length: 18 }, (_, i) => String(2027 - i));
  function loadYear(y) {
    if (!yearsList.includes(y)) throw Error("Year");
    if (!budgets.has(y))
      budgets.set(
        y,
        new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = prefix + "oversikt/budsjett/" + y + ".js";
          script.onerror = () => reject(Error("Årsfil mangler"));
          script.onload = () => {
            try {
              const bytes = Uint8Array.from(atob(window.stageFiles[y]), (x) =>
                x.charCodeAt(0),
              );
              resolve(
                new Response(
                  new Blob([bytes])
                    .stream()
                    .pipeThrough(new DecompressionStream("gzip")),
                ).json(),
              );
            } catch (e) {
              reject(e);
            }
          };
          document.head.append(script);
        }).catch((e) => {
          budgets.delete(y);
          throw e;
        }),
      );
    return budgets.get(y);
  }
  window.budgetStages = { yearsList, loadYear };
  const paths = {
    base: "index.html",
    overview: "oversikt/index.html",
    lab: "analyse/index.html",
  };
  const url = (zone, route) =>
    (zone === area ? "" : prefix + paths[zone]) + "#" + route;
  const sections = [
    [
      "Budsjett",
      [
        ["base", "budsjett", "Budsjett og regnskap"],
        ["overview", "budsjett", "Budsjettløp"],
        ["overview", "oversikt", "Nasjonal oversikt"],
        ["lab", "historikk", "Alternative kostnader"],
        ["lab", "modell", "Budsjettmodell"],
      ],
    ],
    [
      "Stat",
      [
        ["overview", "stat", "Virksomheter"],
        ["base", "bemanning", "Bemanning og lønn"],
        ["base", "resultater", "Kjerneoppgaver"],
        ["overview", "resultat", "Tjenestemål"],
        ["lab", "universitet", "Universiteter"],
      ],
    ],
    [
      "Kommuner",
      [
        ["overview", "historikk", "Tjenester over tid"],
        ["base", "kommuner", "Kommuneregnskap"],
        ["overview", "kommune", "Kommunekart"],
        ["lab", "kommune", "Effektivitet"],
      ],
    ],
    [
      "Undersøk",
      [
        ["overview", "sjekk", "Hva bør undersøkes?"],
        ["base", "revisjon", "Revisjon og innsyn"],
        ["overview", "kontroll", "Observasjoner"],
        ["overview", "innkjop", "Innkjøp"],
        ["overview", "tester", "Hypoteser"],
        ["lab", "norden", "Norden"],
        ["overview", "rapport", "Ukesrapport"],
        ["lab", "data", "Data og API"],
      ],
    ],
  ];
  const searchId = area === "overview" ? "search" : "siteSearch",
    resultsId = area === "overview" ? "matches" : "siteResults";
  header.innerHTML = `<div class="siteRow"><a class="siteHome" href="${url("base", "budsjett")}"><svg width="23" height="22" viewBox="0 0 29 27" aria-hidden="true"><path fill="#79e3bc" d="M0 26V15H7V26ZM10 26V8H17V26ZM20 26V1H27V26Z"/></svg>Statsbudsjettet</a>
<div class="siteFinder"><input type="search" autocomplete="off" id="${searchId}" placeholder="Søk" aria-label="Søk i hele nettstedet"><div class="siteResults" id="${resultsId}" hidden></div></div>
<button id="siteToggle" aria-expanded="false" aria-controls="siteMenu">☰ Meny</button></div>
<nav id="siteMenu" hidden aria-label="Alle analyser"></nav>
<nav id="siteMain" aria-label="Hovedmeny"></nav><nav id="siteSub" aria-label="Relaterte analyser"></nav>`;
  const get = (id) => document.getElementById(id);
  const menu = get("siteMenu"),
    toggle = get("siteToggle"),
    input = get(searchId),
    results = get(resultsId);
  const store = (key, value) => {
    try {
      if (value !== undefined)
        sessionStorage.setItem("budgetSite:" + key, value);
      return sessionStorage.getItem("budgetSite:" + key);
    } catch {
      return null;
    }
  };
  window.townLink = (code) =>
    "#historikk/kommune/" +
    code +
    "/" +
    (store("townArea") || "253") +
    "/" +
    (store("townYears") || "2024/2025");
  window.searchLink = (href) =>
    href.replace(/#historikk\/kommune\/(\d{4})$/, (_, code) =>
      window.townLink(code),
    );
  function showMenu(open) {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    results.hidden = true;
  }
  toggle.onclick = () => showMenu(menu.hidden);
  const anchor = (tag, href, title, active = false) => {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = title;
    if (active) a.setAttribute("aria-current", "page");
    tag.append(a);
    return a;
  };
  const index = sections.flatMap(([label, links]) =>
    links.map(([zone, key, name]) => [
      name,
      url(zone, key),
      (label + " " + name).toLowerCase(),
    ]),
  );
  for (const [title, links] of sections) {
    const group = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = title;
    group.append(heading);
    for (const [zone, key, name] of links) anchor(group, url(zone, key), name);
    menu.append(group);
  }
  const actions = document.createElement("div");
  actions.className = "siteTools";
  actions.innerHTML = `<button id="theme">Mørk modus</button>${area === "base" ? '<button id="info">Metode og kilder</button>' : ""}`;
  menu.append(actions);
  function mode(dark) {
    document.documentElement.dataset.mode = dark ? "dark" : "light";
    get("theme").textContent = dark ? "Lys modus" : "Mørk modus";
  }
  try {
    mode(localStorage.getItem("mode") === "dark");
  } catch {
    mode(false);
  }
  get("theme").onclick = () => {
    mode(document.documentElement.dataset.mode !== "dark");
    try {
      localStorage.setItem("mode", document.documentElement.dataset.mode);
    } catch {}
  };
  function update() {
    const [slug, a, b, c, d, e] = location.hash.slice(1).split("/");
    const current =
      slug || { base: "budsjett", overview: "oversikt", lab: "kommune" }[area];
    const main = get("siteMain"),
      sub = get("siteSub");
    main.replaceChildren();
    sub.replaceChildren();
    showMenu(false);
    input.value = "";
    const active = (z, k) =>
      z === area && (current === k || (current === "etat" && k === "stat"));
    const group = sections.findIndex(([, links]) =>
      links.some(([z, k]) => active(z, k)),
    );
    let town =
      area === "base" && slug === "kommuner"
        ? a
        : area === "overview" &&
            (slug === "kommune" ||
              (slug === "historikk" && ["ssb", "kpr", "kommune"].includes(a)))
          ? b
          : area === "lab" && slug === "kommune"
            ? a
            : null;
    let org =
      area === "base" && ["resultater", "bemanning"].includes(slug)
        ? a
        : area === "overview" && ["stat", "etat"].includes(slug)
          ? a
          : area === "overview" && slug === "historikk"
            ? b
            : null;
    if (!town && area === "base" && slug === "kommuner") town = "0301";
    if (
      !town &&
      ((area === "overview" &&
        ["kommune", "historikk"].includes(slug) &&
        !["st", "sf", "dbh", "npr"].includes(a)) ||
        (area === "lab" && ["", "kommune"].includes(slug)))
    )
      town = "1506";
    if (!org && area === "base" && slug === "bemanning") org = "915429785";
    if (!org && area === "base" && slug === "resultater") org = "889640782";
    if (/^\d{4}$/.test(town)) store("town", town);
    if (/^\d{9}$/.test(org)) store("org", org);
    if (
      area === "base" &&
      slug === "kommuner" &&
      /^\d{4}$/.test(a) &&
      /^\d{4}$/.test(b) &&
      /^\d{4}$/.test(c)
    )
      store("townYears", b + "/" + c);
    if (
      area === "base" &&
      ["resultater", "bemanning"].includes(slug) &&
      /^\d{4}$/.test(b) &&
      /^\d{4}$/.test(c)
    )
      store("orgYears", b + "/" + c);
    if (
      area === "overview" &&
      slug === "historikk" &&
      ["ssb", "kpr", "kommune"].includes(a) &&
      /^\d{4}$/.test(b) &&
      +d >= 2015 &&
      +e <= 2025 &&
      +d < +e
    )
      store("townYears", d + "/" + e);
    if (
      slug === "historikk" &&
      a === "kommune" &&
      /^(FGK9|[0-9]{1,3})$/.test(c)
    )
      store("townArea", c);
    town = store("town");
    org = store("org");
    const townYears = store("townYears") || "2024/2025",
      orgYears = store("orgYears") || "2024/2025";
    const contextual = (z, k) => {
      let route = k;
      if (town) {
        if (z === "base" && k === "kommuner")
          route += "/" + town + "/" + townYears;
        if (z === "overview" && k === "kommune") route += "/day/" + town;
        if (z === "lab" && k === "kommune") route += "/" + town;
        if (z === "overview" && k === "historikk")
          route +=
            "/kommune/" +
            town +
            "/" +
            (store("townArea") || "253") +
            "/" +
            townYears;
      }
      if (org) {
        if (z === "base" && ["resultater", "bemanning"].includes(k))
          route += "/" + org + "/" + orgYears;
        if (z === "overview" && k === "stat") route = "etat/" + org;
      }
      if (
        z === "overview" &&
        k === "budsjett" &&
        area === "base" &&
        window.budgetLink
      )
        route = window.budgetLink();
      return url(z, route);
    };
    for (const [i, [title, links]] of sections.entries()) {
      const [z, k] = links[0];
      anchor(main, contextual(z, k), title, group === i);
      if (group === i)
        for (const [zone, key, label] of links)
          anchor(sub, contextual(zone, key), label, active(zone, key));
    }
    for (const [i, [, links]] of sections.entries())
      for (const [j, [z, k]] of links.entries()) {
        if (
          (k === "historikk" && z === "overview") ||
          ["kommuner", "kommune", "bemanning", "resultater"].includes(k)
        )
          menu.children[i].querySelectorAll("a")[j].href = contextual(z, k);
      }
    if (group === 1 && org)
      anchor(sub, url("overview", "stat"), "Alle virksomheter");
    if (group === 2 && town)
      anchor(
        sub,
        url("overview", "sjekk/21/day/2025/" + town),
        "Undersøk kommunen",
      );
    if (group === 0 && area === "base")
      anchor(sub, "#metode", "Metode").onclick = (e) => {
        e.preventDefault();
        get("info").click();
      };
    const chosen = sub.querySelector("[aria-current]");
    if (chosen && sub.scrollWidth > sub.clientWidth)
      sub.scrollLeft = Math.max(0, chosen.offsetLeft - sub.offsetLeft - 12);
  }
  window.updateSite = update;
  update();
  window.addEventListener("hashchange", update);
  window.addEventListener("pageshow", update);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!menu.hidden) toggle.focus();
      showMenu(false);
    }
  });
  document.addEventListener("click", (event) => {
    if (!header.contains(event.target) || event.target.closest("a,#info"))
      showMenu(false);
  });
  window.siteIndex = index;
  let ready;
  function load(file) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = prefix + "oversikt/" + file;
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    });
  }
  async function lookup() {
    if (area === "overview") return;
    if (!window.monitorData || !window.reviewData)
      await Promise.all([load("metrics.js"), load("review-data.js")]);
    const data = await new Response(
      new Blob([
        Uint8Array.from(atob(window.monitorData), (x) => x.charCodeAt(0)),
      ])
        .stream()
        .pipeThrough(new DecompressionStream("gzip")),
    ).json();
    for (const [label, href, words] of window.siteRows(data)) {
      index.push([
        label,
        url(href.startsWith("#") ? "overview" : "base", href.split("#")[1]),
        words,
      ]);
    }
  }
  window.siteRows = (D) => {
    const entries = Object.entries,
      orgs = entries(D.entities).sort((a, b) =>
        a[1].name.localeCompare(b[1].name, "nb"),
      ),
      reviewData = window.reviewData;
    return [
      ...orgs.map(([k, e]) => [
        "Virksomhet · " + e.name,
        "#etat/" + k,
        k +
          " " +
          e.task +
          " " +
          reviewData[k].links
            .map((t) => [t.topic, t.summary, t.extract].join(" "))
            .join(" "),
      ]),
      ...entries(D.towns).map(([k, t]) => [
        "Kommune · " + t.name,
        "#historikk/kommune/" + k,
        k,
      ]),
      ...D.findings.map((f) => [
        D.labels[f.kind] + " · " + f.name + " · " + f.year,
        "../index.html#revisjon/sak/" + f.id,
        f.key,
      ]),
      ...entries(D.posts).map(([k, r]) => [
        "Post " + k + " · " + r[0] + " · " + (r[1] || ""),
        "../index.html#budsjett/" + k,
        k.padStart(6, "0"),
      ]),
      ...entries(D.buyers).flatMap(([k, r]) =>
        r.links.map(([n]) => [n + " · " + r.name, "#innkjop/" + k, k]),
      ),
      ...D.tests.map((t) => [
        t.area + " · " + t.label + " · " + t.x,
        "#tester/" + encodeURIComponent(t.area),
        t.table,
      ]),
    ].map(([t, url, s]) => [t, url, (t + " " + s).toLowerCase()]);
  };
  if (area !== "overview") {
    input.oninput = async () => {
      const q = input.value.trim().toLowerCase().split(/\s+/);
      showMenu(false);
      if (!q[0]) return;
      results.hidden = false;
      results.textContent = "Søker …";
      try {
        await (ready ??= lookup());
      } catch {
        results.textContent = "Søket kunne ikke lastes.";
        ready = null;
        return;
      }
      if (
        input.value.trim().toLowerCase() !== q.join(" ") &&
        input.value.trim().toLowerCase().replace(/\s+/g, " ") !== q.join(" ")
      )
        return;
      results.replaceChildren();
      for (const [label, href] of index
        .filter((r) => q.every((word) => r[2].includes(word)))
        .slice(0, 20)) {
        anchor(results, window.searchLink(href), label);
      }
      if (!results.children.length) results.textContent = "Ingen treff";
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") results.querySelector("a")?.click();
    };
  }
  input.addEventListener("focus", () => {
    if (!menu.hidden) showMenu(false);
  });
})();
