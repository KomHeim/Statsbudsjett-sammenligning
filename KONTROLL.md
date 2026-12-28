# Hva bør undersøkes?

[Åpne analysen](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#sjekk). Første versjon 28. desember 2026. Velg rad for dokumentasjon, referanser og relevante lenker. Søket begrenser også eksporten. År er regnskapsår med mindre annet er oppgitt. Årsfilene rulleres etter avstemming.

## 20 · Kostnader og tjenester

Kommunene følger [historikkens geografiske avgrensning](HISTORIKK.md). KOSTRA 12367 og 12292 kobles på historisk kommunenummer og år. Brutto driftsutgift i 2025-kroner deles på registrerte oppholdsdøgn i institusjon (funksjon 253) eller brukere av hjemmetjenester (tidligere 254, senere summen av 257 og 258). Vi utelater 2018–2019 på grunn av registreringsendring og 2023–2024 for hjemmetjenester på grunn av funksjonsdeling. Begge år må ha positive utgifter og volum. Første sammenligning er 2015–2016. I 2024–2025 har 356 av 357 kommuner tall for begge serier.

Kontrolltall viser blant annet innbyggere over 79 år, legetimer, andel vurdert av lege, omfattende bistandsbehov, gjennomsnittlige tildelte timer, årsverk og utgifter til innleide sykepleiere. SSB, KS og NSF/Zynk har forskjellige dekningsområder. Se kommuneregnskapets kildetekst. Innleie i kroner er KPI-justert. Tildelte timer er ikke nødvendigvis leverte timer. Måltallene for hjemmetjenester fra SSB har en annen avgrensning enn årlige unike KPR-brukere av helsetjenester i hjemmet.

For staten gjelder utgiften hele virksomheten. Begge år må være fullstendige og følge samme regnskapsprinsipp. Første versjon har 598 målpar fra 2016–2017 til 2024–2025. De nyeste gjelder 113 virksomheter, eldre par kommer fra DBH, Statsforvalteren og Stortinget. En virksomhet kan ha flere mål. Unngå summering. Se også [tjenestevurderingen](VURDERING.md).

## 21 · Signaler og oppfølging

Årlig vekst = 100 × (ny verdi / tidligere verdi − 1). Kommuner måles etter enhetskostnad, staten etter samlet realdrift. Innen hver serie og hvert år er robust z = 0,67449 × (vekst − median) / median absoluttavvik. Vi krever minst 30 observasjoner og positivt medianavvik. Absolutt z fra 3,5 er et beskrivende signal. Snarveien til høy vekst viser kun positiv z fra 3,5. Dette er ingen hypotesetest. Gruppene kan ha svært forskjellige oppgaver.

Separate sorteringer viser blant annet fall i volum, lavere kostnad per døgn, ledere per 100 avtalte årsverk og konsulentandel. Ledertetthet er en begrenset indikator på administrasjon. Manglende resultatmål betyr at vi mangler et målpar i denne analysen. Innsynsutkast bruker valgte tall og kan kopieres. Ingen forespørsel sendes.

## 22 · Sammenlignbare kommuner

Se [effektivitetsmodellen](ANALYSE.md). Modellgap er 2025-kostnad × (1 − estimert effektivitet). Den lineære modellen kombinerer referansekommuner med krav til legetimer og legevurdering. Den har nok grunnlag for 250 kommuner. Manglende estimater vises separat. Følsomheten ved fjerning av referanser finnes i detaljanalysen. Ingen summering til nasjonalt sparebeløp.

Ny treårskontroll bruker referansegruppen valgt i 2025 og sammenligner døgnkostnaden i 2023, 2024 og 2025 med årets median i denne gruppen. Minst åtte gyldige referanser kreves hvert år. Kommunene kan ligge over medianen uten å være ineffektive. Et positivt modellgap kan også forekomme under medianen.

## 23 · Tildelingsbrev og rapporter

[Dokumentliste](tools/check_sources.json) med 12 PDF-er fra Finansdepartementet og Digitaliserings- og forvaltningsdepartementet. Hver kjøring leser 2025-brev og årsrapporter for Skatteetaten, Tolletaten, SSB, DFØ, Finanstilsynet og Datatilsynet. Søkeord og treff per PDF-side er definert i [byggeprogrammet](tools/checks.py). Sidetallene er PDF-posisjoner. Et tema kan gjelde ulike mål i de to dokumentene. Treff krever manuell tolkning og fravær av treff beviser ikke manglende rapportering.

## 24 · Ventetider

[Prop. 1 S 2026–2027](https://www.regjeringen.no/no/dokumenter/prop.-1-s-20262027/id3175316/?ch=3) gir nasjonale mål og faktiske dager per fagområde for 2025. Avvik = faktisk − mål. [Prop. 1 S 2025–2026, tabell 5.1](https://www.regjeringen.no/contentassets/a0340b65b5bf46aea7ba280a0c3f4059/no/pdfs/prp202520260001hoddddpdfs.pdf#page=325) gir samlede regiontall for 2023 og 2024. Begge utdrag kontrolleres mot publiserte tall. Eksporten gjelder fagområdene. Helsedirektoratets NKI krever abonnement og er fortsatt uten tilkobling. Se [grensesnittbeskrivelse](HISTORIKK.md).

## 25 · Leverandører

[Utvalget av TED-kontrakter](SPOR.md) grupperes etter kjøper og kunngjøringsår. Positive verdier og minst tre tildelinger kreves. HHI = 10 000 × summen av kvadrerte leverandørandeler. Vi ser også etter om årets største leverandør var registrert hos kjøperen året før. Manglende foregående utvalg gir ukjent status. 2026 er delår. Konsulentandelen er et separat regnskapsmål for kjøpere med samme identifikator. Vi kjenner ikke betalingene til leverandørene.

## 26 · Replikerte hypoteser

To drivere, endring i drift og lønn per innbygger, kombineres med åtte forhåndsvalgte tjenestemål. Endring i utgift er prosentvis, endring i tjenestemål er i opprinnelig enhet. Felles prisjustering innen hver periode endrer ikke rangrekkefølgen. Lese- og regnemålene har seriebrudd. Tolv kombinasjoner kan testes både 2020–2022 og 2023–2025. Samme kommuner kan inngå i begge perioder.

Vi sentrerer rangene innen fire folketallsgrupper, beregner korrelasjon og tester med 5 000 permutasjoner innen gruppene. 1 000 bootstrap-utvalg gir et 95 % intervall med faste rangtransformasjoner. Følsomhetskolonnen utelater kommuner under 5 000 innbyggere. Minst 60 observasjoner kreves. Benjamini–Yekutieli korrigerer for flere tester separat i hver periode. Samme fortegn og q ≤ 0,05 i begge kreves. Ingen av de tolv besto dette i første kjøring. Dette utelukker verken effekter eller andre forklaringer.

## 27 · Norden

Eurostat hlth_co_disch2 (alle aldre, begge kjønn, A-T_Z) og hlth_rs_bds1 (HBEDT, TOTAL) per 100 000 innbyggere. Utskrivninger per tilgjengelig seng er et aktivitetsmål, ikke kvalitetsjustert produktivitet. Helsetjenestenes organisering, diagnosefordeling og liggetid varierer. Kostnader gjelder hele offentlig helse (COFOG GF07, PPS per innbygger). 33 landår i 2010–2021. Senere år mangler i den historiske utskrivningsserien. Se [nordiske utgifter](ANALYSE.md) for nyere kostnadstall.

## 28 · Tiårig budsjettbane

Velg én av seks utgiftsgrupper i 2025-regnskapet. For år t fra 1 til 10 blir referansen grunnbeløp × (1 + realvekst)^t. Alternativet er referansen × (1 − årlig reduksjon)^t. Brutto er differansen. Netto trekker fra antatt skattetap og i første år en omstillingskostnad angitt som andel av første års brutto. Nåverdien summerer netto / (1 + realrente)^t. Følsomheten varierer reduksjonen med ±50 %. Standardvalgene er illustrerende forutsetninger. Verken gjennomførbarhet eller uendret tjenestekvalitet er gitt. [Samlet modell](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#modell) håndterer kombinasjoner og beløpsmål.

## Etterprøving

GitHub Actions kjører `python tools/checks.py --refresh` etter historikk og analysegrunnlag. Kildene ligger i GitHub-utgaven som bearbeidede data. I `oversikt/checks-data.js` er `window.checkData` Base64-kodet gzip av JSON. Feltet `sources` har URL og SHA-256 for de 16 nye uttrekkene. Gjenta med samme Git-versjon og mellomlagrede filer i `.cache/checks` uten `--refresh`. Råfiler kan endres hos kilden. `python tests/test_checks.py` kontrollerer beregninger og dekning, og `tests/monitor_browser.py` prøver alle ni visninger på to skjermstørrelser. Feil stopper publisering.
