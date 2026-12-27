"use strict";
const years = Array.from({ length: 18 }, (_, i) => 2010 + i);
const excluded = [2440, 2442, 2800, 5440, 5507, 5508, 5509, 5685, 5800];
const chapter = (k) => Math.floor(k / 100);
const core = (k) => k % 100 < 90 && !excluded.includes(chapter(k));
const code = (k) => chapter(k) + "." + String(k % 100).padStart(2, "0");
const s = {
  a: 2010,
  b: 2027,
  key: "b",
  income: false,
  real: true,
  core: true,
  level: "chapter",
  limit: 35,
};
let db, refs, ids;
const cpi = (y) => db.cpi[y - 2010];
const money = (n, y) =>
  n == null ? null : s.real ? (n * cpi(s.b)) / cpi(y) : n;
const change = (v, w) => (v > 0 && w != null ? (w / v - 1) * 100 : null);
const rec = (k, y) => db.posts[k]?.[y] || {};
const inScope = (k) => k >= 300000 === s.income && (!s.core || core(k));
const maxBy = (arr) => arr.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
function sum(keys) {
  const series = {};
  for (const k of keys)
    for (const [y, row] of Object.entries(db.posts[k])) {
      const d = (series[y] ??= {});
      for (const key of ["b", "r", "f", "partial"])
        if (row[key] != null) d[key] = (d[key] ?? 0) + row[key];
    }
  return series;
}
const norm = (u) =>
  u
    .toLowerCase()
    .split(/, (?:kan |overslags|stikkord)/)[0]
    .replace(/[.,\s–-]/g, "");
function breaks(k) {
  const list = years.filter(
    (y) => y >= s.a && y <= s.b && rec(k, y)[s.key] != null,
  );
  return list.filter((y, i) => {
    if (!i) return false;
    const prev = list[i - 1],
      t = rec(k, prev),
      u = rec(k, y);
    return y > prev + 1 || norm(t.c) !== norm(u.c) || norm(t.n) !== norm(u.n);
  });
}
function metrics(series) {
  const from = series[s.a]?.[s.key] ?? null,
    to = series[s.b]?.[s.key] ?? null;
  const start = money(from, s.a),
    delta = to == null || start == null ? null : to - start;
  return { from, to, start, delta, pct: change(start, to) };
}
function describe(keys, c = false) {
  const id = c ? chapter(keys[0]) : keys[0],
    series = c ? sum(keys) : db.posts[id];
  const avail = years.filter(
    (y) => y >= s.a && y <= s.b && series[y]?.[s.key] != null,
  );
  const m = metrics(series),
    year = avail.at(-1),
    d = rec(
      keys.find((k) => rec(k, year)[s.key] != null) ?? keys[0],
      year ?? Object.keys(db.posts[keys[0]]).at(-1),
    );
  const warn = !c && breaks(id).length > 0;
  const kind = !avail.length
    ? "none"
    : m.start == null && m.to == null
      ? "mid"
      : m.start == null
        ? "new"
        : m.to == null
          ? "gone"
          : warn
            ? "warn"
            : m.delta > 0
              ? "up"
              : m.delta < 0
                ? "down"
                : "equal";
  return {
    ...m,
    id,
    keys,
    c,
    series,
    kind,
    warn,
    name: c ? d.c : d.n,
    title: d.c,
    weight: (m.to ?? 0) - (m.start ?? 0),
  };
}
function groups() {
  const map = new Map(),
    c = s.level === "chapter";
  for (const k of ids.filter(inScope)) {
    const id = c ? chapter(k) : k;
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(k);
  }
  return [...map.values()]
    .map((keys) => describe(keys, c))
    .filter((o) => o.kind !== "none");
}
const related = [
  [
    "Sykehusenes basis og innsatsstyrte finansiering",
    [73272, 73273, 73274, 73275, 73276],
  ],
  ["Militær støtte på utvalgte poster", [170079, 175021, 175079]],
  [
    "Forsvaret og tidligere grenposter",
    [172001, 173101, 173201, 173301, 173401, 179001, 179201],
  ],
  ["Integreringstilskudd gjennom fire kapitler", [82160, 49660, 29160, 67160]],
  ["Særskilte straffesaksutgifter", [46601, 46670, 46621]],
  ["Frikort og egenandelstak", [275270, 275271, 275272]],
  ["Nasjonal sikkerhetsmyndighet", [172301, 45701]],
  ["Veiinvesteringer og OPS", [132029, 132030]],
  ["Bidragsforskott", [262076, 84171, 253170]],
  ["Den norske kirke", [34070, 88070]],
];
const gov = (id, hash) =>
  "https://www.regjeringen.no/no/dokumenter/prop.-1-s-20262027/id" +
  id +
  "/?ch=2#" +
  hash;
const events = [
  [
    [267070, 267071, 267072],
    2027,
    "Forslaget regner med at trygdeoppgjørene i 2026 og 2027 løfter grunnpensjon med 3,3 mrd. kr, tilleggspensjon med 6,7 mrd. kr og inntektspensjon med 2,1 mrd. kr. Overgangen mellom pensjonsmodellene kommer i tillegg.",
    gov(3175670, "kap6-p1278"),
  ],
  [
    [265570],
    2027,
    "Departementet beregnet at trygdeoppgjørene i 2026 og 2027 økte utgiftsanslaget med 6,024 mrd. kr. Dette er en nominell virkning. Den overlapper med prisjusteringen i grafen.",
    gov(3175670, "kap6-p1158"),
  ],
  [
    [265070],
    2027,
    "Regjeringen la til grunn 4,0 prosent økning i sykepengegrunnlaget og 0,4 prosent flere sysselsatte i 2027. Begge deler påvirker kostnaden ved et gitt sykefravær.",
    gov(3175670, "kap6-p1074"),
  ],
  [
    [265170],
    2027,
    "To tiltak trekker anslaget for arbeidsavklaringspenger ned. Departementet forventet at overgang til andre ytelser i ungdomsprogrammet og forsøket med aktivitetspenger reduserte behovet med henholdsvis 40 og 166 mill. kr.",
    gov(3175670, "kap6-p1108"),
  ],
  [
    [135273],
    2027,
    "Bane NOR brukte i 2026 tidligere opparbeidede midler på investeringene. I 2027 skal bevilgningen igjen dekke årets produksjon. Det gir vekst i bevilgningen selv om produksjonen kan endre seg mindre.",
    gov(3175333, "kap4-p996"),
  ],
  [
    [171001, 172001],
    2027,
    "En ny modell for Forsvarsbygg fjerner fakturering av infrastrukturleie. Regjeringen foreslo derfor å flytte 2,225 mrd. kr fra Forsvaret til Forsvarsbygg. Det flytter utgiften mellom to kapitler.",
    gov(3175722, "kap3-p200"),
  ],
  [
    [57160],
    2027,
    "Regjeringen foreslo 211,61 mrd. kr i innbyggertilskudd. Stortinget vedtok 214,24 mrd. kr. Vedtaket er 2,64 mrd. kr over forslaget. Departementets tekst forklarer derfor bare deler av utviklingen.",
    gov(3175192, "kap5-p442"),
  ],
  [
    [57260],
    2027,
    "Forslaget var 59,51 mrd. kr. Stortinget vedtok 61,75 mrd. kr. Avviket mellom forslag og vedtak kommer i tillegg til endringene i kommuneopplegget departementet beskrev.",
    gov(3175192, "kap5-p465"),
  ],
  [
    [23160, 23165, 57160],
    2011,
    "Barnehagetilskudd ble innlemmet i kommunenes rammetilskudd. Post 231.60 ble senere brukt til andre bemanningstiltak. Et fall på denne koden sier derfor lite om samlet bruk på barnehager.",
    "https://www.regjeringen.no/no/dokumenter/prop-1-s-20102011/id617299/?ch=2",
  ],
  [
    [265570, 265571, 265572],
    2015,
    "Uføretrygd erstattet uførepensjon. Beskatning som lønn ble kompensert gjennom høyere bruttoytelser. Flere tidligere deler av pensjonen forsvinner som egne poster. Sammenlign hele kapittel 2655.",
    "https://www.regjeringen.no/no/dokumenter/prop.-1-s-asd-20152016/id2455849/?ch=2",
  ],
  [
    [267072],
    2017,
    "Koden gikk fra ventetillegg til inntektspensjon. Vekst fra det gamle beløpet måler to forskjellige ytelser. Følg heller kapittel 2670.",
  ],
  [
    [73270, 73286],
    2027,
    "Av forslaget til særskilte tilskudd på post 70 gjelder 7,46 mrd. kr håndtering av tidligere opparbeidet driftskreditt. Ytterligere 348,2 mill. kr foreslås flyttet fra post 78. Dette øker beløpet uten tilsvarende vekst i ny pasientbehandling.",
    gov(3175316, "kap4-p388"),
  ],
  [
    [73272, 73273, 73274, 73275, 73276],
    2027,
    "I forslaget øker den aktivitetsbaserte andelen fra 30 til 40 % i somatikken og fra 25 til 30 % i poliklinisk psykisk helsevern og rusbehandling. Det flytter 11,06 mrd. kr fra basis til post 76. Se summen av postene 72–76.",
    gov(3175316, "kap4-p464"),
  ],
  [
    [175021, 175079],
    2027,
    "Departementet la erfaringer fra 2025 og 2026 til grunn for fordelingen mellom materiell og gjennomføring på post 21 og tilskudd på 79. En forskyvning mellom dem kan gi store utslag på hver enkelt.",
    gov(3175722, "kap3-p347"),
  ],
  [
    [46601, 46670, 46621],
    2027,
    "Departementet foreslo å flytte juridisk bistand fra post 70 til 21 av budsjettekniske grunner. Det forklarer hvorfor post 70 forsvinner samtidig som 21 kommer inn.",
    gov(3175360, "kap3-p683"),
  ],
  [
    [82160, 49660, 29160, 67160],
    2027,
    "Kommunene får tilskudd i bosettingsåret og de fire neste årene. Før 2017 lå tilskuddet under 821.60. Departementet begrunner fallet i 2027 med færre flyktninger i målgruppen. Den store gruppen fra Ukraina i 2022 går ut av ordningen.",
    gov(3175670, "kap6-p854"),
  ],
];
