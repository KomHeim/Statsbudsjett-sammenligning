"use strict";
window.stageFiles = {};
const budgets = new Map(),
  yearsList = Array.from({ length: 18 }, (_, i) => String(2027 - i));
const stageNames = ["Saldert", "Etter vårsesjonen", "Nysaldert", "Regnskap"];
const postCode = (k) => Math.floor(Number(k) / 100) + "." + String(k).slice(-2);
const prettyKr = (n) => (Number.isFinite(n) ? fmt(n, 0) + " kr" : "–");
const compareStage = (a, b) =>
  Number.isFinite(a) && Number.isFinite(b) ? b - a : null;
const signedKr = (n) => (n > 0 ? "+" + prettyKr(n) : prettyKr(n));
function loadYear(y) {
  if (!yearsList.includes(y)) throw Error("Year");
  if (!budgets.has(y))
    budgets.set(
      y,
      new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "budsjett/" + y + ".js";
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
function budgetShell(year, side) {
  const scope = location.hash.split("/")[4] === "kjerne" ? "kjerne" : "alle";
  if (!yearsList.includes(year)) year = "2025";
  return (
    hero(
      "Fra bevilgning til regnskap",
      "Sammenlign vedtak og regnskapsførte beløp for samme budsjettår. Alle beløp er i løpende kroner.",
      "Stortinget · Meld. St. 3",
    ) +
    menu(
      select(
        "stageYear",
        yearsList.map((y) => [y, y]),
        year,
        "Budsjettår",
      ),
      select(
        "stageSide",
        [
          ["ut", "Utgifter"],
          ["inn", "Inntekter"],
        ],
        side === "inn" ? "inn" : "ut",
        "Side",
      ),
      select(
        "stageScope",
        [
          ["alle", "Alle poster"],
          ["kjerne", "Uten olje, fond og lån"],
        ],
        scope,
        "Utvalg",
      ),
      old("budsjett", "Realvekst over flere år"),
    ) +
    `<div id="stageBody" aria-live="polite">Åpner ${year} …</div>`
  );
}
function budgetDetail(y, key, row, data, side) {
  const [c, n, b, v, f, r, t, a, u] = row;
  const values = [b, v, f, r],
    max = Math.max(...values.map((x) => Math.abs(x || 0)), 1);
  const code = postCode(key);
  const proposal = data.proposals[key],
    report = data.notes[key];
  const bars = values
    .map(
      (x, i) =>
        `<div class="stageBar"><span>${stageNames[i]}</span><div><i style="width:${x == null ? 0 : (100 * Math.abs(x)) / max}%"></i></div><b>${prettyKr(x)}</b></div>`,
    )
    .join("");
  const diff = compareStage(f, r);
  const reasons = menu(
    ...[
      proposal &&
        link(
          proposal[2] || proposal[0],
          proposal[2]
            ? "Forslag · " + data.topics[proposal[1]]
            : "Omtale i Prop. 1 S",
        ),
      report && link(report, "Omtale i statsregnskapet"),
      D.posts[key] &&
        old("budsjett/" + key, "Artskonto, regnskapsfører og historikk"),
    ].filter(Boolean),
  );
  return panel(
    esc(code + " · " + c),
    `<h3>${esc(n)}</h3><div class="duo"><div>${bars}${tip("Stolpelengde viser absolutt beløp. Strek betyr at et trinn mangler.")}</div><div>${table(
      ["Endring", "Beløp"],
      [
        ["Saldert til vårstatus", signedKr(compareStage(b, v))],
        ["Vårstatus til nysaldert", signedKr(compareStage(v, f))],
        ["Samlet budsjettendring", signedKr(compareStage(b, f))],
        ["Regnskap minus nysaldert", signedKr(diff)],
        ["Regnskap minus saldert", signedKr(compareStage(b, r))],
      ],
    )}</div></div>` +
      (side === "ut" && a != null
        ? tip(
            "Overført fra året før " +
              prettyKr(t) +
              ". Disponibelt " +
              prettyKr(a) +
              ". Regnskap minus disponibelt " +
              signedKr(compareStage(a, r)) +
              ". Overført til neste år " +
              prettyKr(u) +
              ". Et positivt avvik mot nysaldert kan dekkes av overføringer eller fullmakter.",
          )
        : "") +
      (proposal
        ? tip(
            "Proposisjonen beskriver regjeringens forslag. Sjekk vedtaket og det faktiske regnskapet før du tilskriver en endring en bestemt årsak.",
          )
        : "") +
      reasons,
    link(
      "#budsjett/" + y + "/" + side + "//" + $("stageScope").value,
      "Tilbake til listen",
    ),
  );
}
function stageSources(data) {
  return menu(
    ...entries({
      original: "Saldert vedtak",
      spring: "Vårstatus · Stortinget",
      final: "Nysaldert · Excel",
      account: "Årets bevilgning og regnskap",
    })
      .filter(([k]) => data.links[k])
      .map(([k, n]) => link(data.links[k], n)),
    reviewMethod(),
  );
}
function stageTable(y, side, data, rows) {
  const sort = $("stageOrder").value,
    query = $("stageQuery").value.toLocaleLowerCase("nb").trim().split(/\s+/);
  const col = {
    end: [4, 5],
    original: [2, 5],
    revision: [2, 4],
    spring: [2, 3],
    autumn: [3, 4],
  }[sort];
  let list = rows.filter(([k, r]) =>
    query.every((q) =>
      (postCode(k) + " " + k + " " + r[0] + " " + r[1])
        .toLocaleLowerCase("nb")
        .includes(q),
    ),
  );
  if (col) {
    const value = (r) => Math.abs(compareStage(r[col[0]], r[col[1]]));
    list = list
      .filter(([, r]) => r[col[0]] != null && r[col[1]] != null)
      .sort((a, b) => value(b[1]) - value(a[1]));
  }
  const out = list.map(([k, r]) => ({
    aar: y,
    side,
    kapittel: Math.floor(+k / 100),
    post: k.slice(-2),
    utvalg: $("stageScope").value,
    overfoert_fra: side === "ut" ? r[6] : null,
    overfoert_til: side === "ut" ? r[8] : null,
    kapittelnavn: r[0],
    postnavn: r[1],
    saldert: r[2],
    etter_vaar: r[3],
    nysaldert: r[4],
    regnskap: r[5],
    disponibelt: side === "ut" ? r[7] : null,
    avvik: col ? compareStage(r[col[0]], r[col[1]]) : compareStage(r[4], r[5]),
    sammenligning: $("stageOrder").selectedOptions[0].textContent,
  }));
  exportData = out;
  const scope = $("stageScope").value;
  const num = (v) => (Number.isFinite(v) ? fmt(v / 1e6, 3) : "–");
  $("stageCount").textContent = list.length + " poster · mill. kr";
  $("stageRows").innerHTML = table(
    ["Kapittel.post · formål", ...stageNames, "Differanse"],
    list.map(([k, r], i) => [
      link(
        "#budsjett/" + y + "/" + side + "/" + k + "/" + scope,
        postCode(k) + " · " + r[0] + " – " + r[1],
      ),
      ...r.slice(2, 6).map(num),
      num(out[i].avvik),
    ]),
  );
}
async function bindStages(key) {
  if (!$("stageYear")) return;
  const y = $("stageYear").value,
    side = $("stageSide").value,
    target = $("stageBody");
  const scope = $("stageScope").value;
  const go = (key = "") =>
    (location.hash = [
      "budsjett",
      $("stageYear").value,
      $("stageSide").value,
      key,
      $("stageScope").value,
    ].join("/"));
  $("stageYear").onchange = () => go(key);
  $("stageSide").onchange = () => go();
  $("stageScope").onchange = () => go();
  try {
    const data = await loadYear(y);
    if (!target.isConnected) return;
    const list = entries(data.rows).filter(
      ([k]) =>
        Number(k) < 300000 === (side === "ut") &&
        (scope === "alle" ||
          (+k % 100 < 90 &&
            ![2440, 2442, 2800, 5440, 5507, 5508, 5509, 5685, 5800].includes(
              Math.floor(+k / 100),
            ))),
    );
    const item = list.find(([k]) => k === key);
    const reviewUrl =
      "https://github.com/KomHeim/Statsbudsjett-sammenligning/blob/main/VURDERING.md";
    const sums = [];
    const totals = stageNames.map((label, i) => {
      const values = list.map(([, r]) => r[2 + i]).filter(Number.isFinite);
      sums.push(values.length ? values.reduce((v, w) => v + w, 0) : null);
      return [
        label,
        money(sums[i]),
        values.length ? values.length + " poster" : "Ikke tilgjengelig",
        data.links[["original", "spring", "final", "account"][i]] ||
          (i === 2 && data.links.account) ||
          reviewUrl,
      ];
    });
    const stepNote = data.links.spring
      ? "Vårstatus fra Stortinget inkluderer revidert budsjett og øvrige vedtak fram til måletidspunktet."
      : "Samlet vårstatus er ikke lagt inn for dette året.";
    const summary =
      y === "2026"
        ? " Årsregnskap for 2026 mangler. Delårstall er utelatt."
        : y === "2027"
          ? " Bare saldert budsjett er tilgjengelig."
          : " Nysaldert er årets bevilgning før overføringer i Meld. St. 3.";
    const choices = [
      ["code", "Postnummer · regnskap minus nysaldert"],
      ["end", "Regnskap minus nysaldert"],
      ["original", "Regnskap minus saldert"],
      ["revision", "Nysaldert minus saldert"],
      ["spring", "Vårstatus minus saldert"],
      ["autumn", "Nysaldert minus vårstatus"],
    ];
    target.innerHTML =
      (item
        ? budgetDetail(y, key, item[1], data, side)
        : key
          ? `<aside>Posten er ikke registrert på denne siden av budsjettet i ${y}. ${link("#budsjett/" + y + "/" + side, "Fjern postvalg")}</aside>`
          : "") +
      cards(totals) +
      (sums[3] != null && sums[2] != null && sums[0] != null
        ? `<aside>${side === "ut" ? "Utgifter" : "Inntekter"} · ${y} &nbsp; <b>${signedKr(sums[3] - sums[0])}</b> mot saldert og <b>${signedKr(sums[3] - sums[2])}</b> mot nysaldert.</aside>`
        : "") +
      tip(
        (scope === "alle" ? "Hele " : "Avgrenset del av ") +
          (side === "ut" ? "utgifts" : "inntekts") +
          "siden for " +
          y +
          (scope === "alle"
            ? ", inkludert olje, fond og lån. "
            : ", uten olje, fond og lån. ") +
          stepNote +
          summary +
          " Tallkortene følger årsvalg, side og utvalg. Søk påvirker bare listen.",
      ) +
      stageSources(data) +
      panel(
        "Budsjettposter",
        menu(
          '<input id="stageQuery" type="search" aria-label="Søk i budsjettposter" placeholder="Søk etter post eller navn">',
          select("stageOrder", choices, "code", "Vis differanse"),
          downloads(),
        ) +
          tip(
            "Ved sortering på avvik vises bare poster med begge beløp, størst absolutt endring først. Åpne en post for eksakte kroner og kildehenvisninger.",
          ) +
          `<h3 id="stageCount"></h3><div id="stageRows"></div>`,
      );
    const update = () => stageTable(y, side, data, list);
    $("stageQuery").oninput = update;
    $("stageOrder").onchange = update;
    target
      .querySelectorAll("[data-save]")
      .forEach((b) => (b.onclick = () => save(b.dataset.save)));
    update();
  } catch (e) {
    target.textContent =
      "Kunne ikke laste budsjettåret. Last inn siden på nytt eller sjekk at budsjettfilene er tilgjengelige.";
    console.error(e);
  }
}
