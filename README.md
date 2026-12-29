# Statsbudsjettet 2010–2027

[**Åpne den interaktive analysen på GitHub Pages**](https://komheim.github.io/Statsbudsjett-sammenligning/)

[Last ned prosjektet som ZIP](https://github.com/KomHeim/Statsbudsjett-sammenligning/archive/refs/heads/main.zip), pakk det ut og åpne **index.html** i en oppdatert nettleser. Behold mappene `oversikt`, `rapporter`, `data`, `api` og `analyse` ved siden av nettsiden. Appen leser data lokalt uten server eller eksterne skript. Bare kildelenkene krever internett.

Forsiden åpner med grafen for saldert budsjett og regnskap. Standardvisningen er utgifter i faste kroner fra 2010 til 2027 uten olje, fond og lån. Åpne en post og utvid «Fra saldert budsjett til regnskap» for å se årets vedtak og regnskap i samme vindu.

Bruk **Budsjett**, **Stat**, **Kommuner** og **Undersøk** fra alle visninger. **Meny** viser alle inngangene samlet. Søk på kommune, etat eller budsjettpost. Fanen husker budsjettvalg, kommune, virksomhet og kompatible årspar mens du navigerer. Åpner du hovedadressen på nytt, starter grafen med standardvalgene.

## Fra bevilgning til tjeneste

- [Hva bør undersøkes?](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#sjekk) samler ni analyser av tjenesteutvikling, avvik, effektivitet, rapportering, ventetid, leverandører, hypoteser, Norden og budsjettbaner. [Beregninger og begrensninger](KONTROLL.md).

- [Tjenester over tid](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#historikk/kommune/1506/253/2024/2025) åpner kommuneprofilen med valg av kommune, tjenesteområde og periode. Under «Alle indikatorer og datakilder» finner du seks kilder med historiske måltall, realkostnader der de finnes og eksport. [Metode og dekning](HISTORIKK.md).

- [Budsjettløp](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#budsjett/2025/ut/60501) viser NAVs driftspost fra saldert budsjett via vårstatus og nysaldert budsjett til regnskapet. Bytt år eller søk etter en annen post.
- [Tjenestemål](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#resultat/opp/utslag/normal) viser både forbedring og forverring ved økt realdrift. Prøv to terskler og se hvilke virksomheter som skifter gruppe.
- [Forbrukertilsynet](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#etat/974761335) viser hvorfor tid fra mottak av en sak og tid fra oppstart av mekling kan utvikle seg ulikt. Se [kilder, beregninger og dekning](VURDERING.md).

## [Nasjonal oversikt](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#oversikt)

- [Sammenlign NAV og Skatteetaten](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#stat/889640782,974761076) eller åpne [NAVs kostnadsfordeling](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#etat/889640782).
- Utforsk [Molde og kommunekartet](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#kommune/day/1506), [42 statistiske hypoteser](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#tester) og [leverandørkonsentrasjon](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#innkjop).
- Se [prioriterte observasjoner](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#kontroll) og [ukesrapporten](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#rapport). Abonner via [RSS](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/feed.xml).
- Åpne [budsjett og regnskap 2010–2027](https://komheim.github.io/Statsbudsjett-sammenligning/#budsjett) direkte. Se [beregninger og kildebegrensninger](OVERSIKT.md) og [status](STATUS.md).

## [Effektivitet og scenarioer](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/)

Undersøk institusjonsomsorg i [Molde](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#kommune/1506), sammenlign universiteter eller se [nordiske utgifter](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#norden). Bruk [historiske alternativer](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#historikk) og [budsjettmodellen](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#modell) for å prøve egne forutsetninger.

[Åpent JSON-API](https://komheim.github.io/Statsbudsjett-sammenligning/api/index.json) · [Parquet-arkiv](https://github.com/KomHeim/Statsbudsjett-sammenligning/releases) · [Metode og avgrensning](ANALYSE.md). Hele løsningen kjører på GitHub. Ved bruk fra ZIP må også mappene analyse og api følge med.

## Følg pengene fra en virksomhet

- [Pengestrømmer](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/strom) viser norsk kjøper og vinner i TED, rammeavtaler, norske resultater på Doffin og tilskudd. Prøv [Molde](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/strom/921221967). Kunngjorte verdier må undersøkes mot fakturaer for å fastslå betaling.
- [Kostnadsdrivere](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/kostnad) sammenholder ledere, årsverk, konsulentkjøp og innleie. [Statistiske avvik](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/monster) viser modellutslag, mulige nivåskifter og panelanalyse.
- [Mål og resultater](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/leveranse) viser styringsrammer, sluttoppgjør og rapporterte gevinster. [Dokumentsøk](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/kilder) leder til aktuelle PDF-sider.

[Metode, datakilder og begrensninger for fase 5–8](SPOR.md)

## [Revisjon og produktivitet](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon)

I revisjonsfanen kan du filtrere observasjoner, undersøke beløp og usikkerhet, åpne enkeltposter og lage et innsynsutkast. Ingen forespørsler sendes. Hvert treff er en grunn til å undersøke mer. Samme utgift kan opptre i flere kontroller.

- [Desemberforbruk](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/liste/dec) sammenlignes med egen historikk.
- [Virksomhetsanalyse](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/etat/889640782) kobler månedstall med drift og aktivitet. [Resultater](https://komheim.github.io/Statsbudsjett-sammenligning/#resultater) viser kjerneoppgaver, behandlingstid, kvalitet og vurderinger for valgte år.
- [Molde og institusjonsomsorg](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/kommune/1506) viser utgift per døgn og hvilke kommuner som er sammenlignbare.
- [Hypoteser](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/tester) viser 16 sammenhenger, inkludert dem uten tydelig statistisk utslag.

[Metode og reproduksjon](METODE.md) · [Status og avgrensninger](STATUS.md)

## [Kommuner og helseutgifter](https://komheim.github.io/Statsbudsjett-sammenligning/#kommuner/0301/2024/2025/1506)

Velg to av 357 kommuner og sammenlign utviklingen i helse og omsorg med andre tjenester. Du kan se brutto utgifter per innbygger i faste kroner, andelen av kommunens netto drift og årsverk per 10 000 innbyggere side om side. Oversikten omfatter 3 688 kommuneregnskap fra 2015 til 2025. Ved kommunedeling og sammenslåing starter vi en ny serie. Rene nummerendringer følger [SSB Klass](https://www.ssb.no/klass/klassifikasjoner/131).

**[Kostnader og tjenester](https://komheim.github.io/Statsbudsjett-sammenligning/#kommuner/1506/2024/2025/0301/14304_8)** viser 56 målepunkter fordelt på 16 områder. Velg for eksempel behandlingstid i byggesaker, hjemmebesøk etter fødsel eller [oppholdsdøgn i institusjon](https://komheim.github.io/Statsbudsjett-sammenligning/#kommuner/1506/2024/2025/0301/12292_37/all). Hvert målepunkt har en kildelenke og vises mot brutto drift i sluttårets kroner. Tabellen sammenligner også endringen med en annen kommune. Kostnadene dekker ofte mer enn det valgte målepunktet. Grafene viser samtidige endringer og kan ikke fastslå årsak eller samlet kvalitet.

- Ny måleserie for [nasjonale prøver](https://www.udir.no/eksamen-og-prover/prover/nasjonale-prover/administrere-nasjonale-prover2/) fra 2022 og endret definisjon av [barnevernets behandlingstid](https://www.ssb.no/statbank/table/12280/) fra 2024 gir brudd. Appen beholder årsverdiene og utelater endringen over bruddet.
- SSB KOSTRA [12367](https://www.ssb.no/statbank/table/12367/) og [12362](https://www.ssb.no/statbank/table/12362/) gir utgifter i kommunekonsernet. Hjemmetjenester følger funksjon 254 til og med 2023 og summen av 257 og 258 deretter. Alle funksjoner i FGK9 avstemmes mot samlet brutto drift. Befolkningsgrunnlaget er [11805](https://www.ssb.no/statbank/table/11805/) per 31. desember.
- [12209](https://www.ssb.no/statbank/table/12209/) og [14534](https://www.ssb.no/statbank/table/14534/) viser årsverksdekning og ansatte omregnet til årsverk. [KS](https://www.ks.no/fagomrader/statistikk-og-analyse/statistikk-om-heltid--deltid/statistikk-for-heltid-og-stillingsstorrelse/) gir en egen serie uten blant annet vikarer. Den dekker 299 kommuner i 2025. Den er ingen fullstendig opptelling av faste stillinger.
- Innleie av sykepleiere fra private byråer følger NSF og Zynk, publisert av Sykepleien i [2023-tallene](https://sykepleien.no/2024/09/sa-mye-penger-brukte-din-kommune-pa-sykepleiervikarer), [2024-tallene](https://sykepleien.no/2025/09/kraftig-reduksjon-i-innleie-av-sykepleiervikarer) og [2025-tallene](https://sykepleien.no/vikarregningen-falt-med-30-prosent-men-knapt-okning-i-sykepleierarsverk). Manglende svar beholdes som ukjent. Fire avvik mellom 2024 og 2025 er merket i visningen. Privat tjenestekjøp på art 370 er ikke vikarutgifter.
- [Molde](https://komheim.github.io/Statsbudsjett-sammenligning/#kommuner/1506/2024/2025/0301) viser egne faste og variable årsverk. [Skiptvet](https://komheim.github.io/Statsbudsjett-sammenligning/#kommuner/3116/2023/2024/0301) viser lokale lønnsarter for tre avdelinger. Disse to eksemplene er lagt inn fra kommunenes årsregnskap med sidehenvisninger i appen. Lokale tall du skriver inn selv, brukes bare i den åpne fanen og inngår ikke i CSV-eksporten.

Kjør `python ../tools/municipal.py` fra en egen arbeidsmappe under prosjektroten, for eksempel `.cache`, med Python 3.10+, openpyxl og curl. Kjør så `python ../tools/services.py` fra samme mappe og til slutt `python ../tools/bundle.py`. Rådata gjenbrukes, så bruk en tom arbeidsmappe ved oppdatering. Test med `node test.mjs` fra roten.


## [Bemanning og ressursbruk](https://komheim.github.io/Statsbudsjett-sammenligning/#bemanning)

Velg en virksomhet og to år fra 2016 til 2025. Sammenligningen deler veksten i bokført lønn på prisstigning, avtalte årsverk, lønn per årsverk og overtid. Du kan også åpne en utgiftspost og se utviklingen i lønn til fast ansatte, midlertidige og overtid fra 2014 der det finnes artskontoer.

- [DFØ](https://statsregnskapet.dfo.no/) gir regnskapet. Kontoene er 500–503, 510–513 og 505–506 / 515–516. Kontantregnskap prioriteres. Periodisert virksomhetsregnskap (SRS) brukes for nettobudsjetterte virksomheter. Konsulenter (670–673) og vikarinnleie (674) vises separat fra 2019.
- SSB gir [avtalte årsverk](https://www.ssb.no/statbank/table/12623/), [deltid](https://www.ssb.no/statbank/table/12624/), [ledere](https://www.ssb.no/statbank/table/12827/) og [folketall](https://www.ssb.no/statbank/table/07459/). I 2025 har 187 virksomheter tall for både årsverk og lønn. Koblingen bruker navn, organisasjonsnummer og utvalgte SSB-koder. Sjekk endret oppgavefordeling ved store hopp.
- [Politiet](https://www.politiet.no/om-politiet/tall-og-fakta/bemanning/) viser faste og midlertidige lønnede årsverk per enhet og stillingskategori fra 2018. Gjennomsnittet inkluderer lønnet foreldrepermisjon. PST er utelatt i denne statistikken. Politiets nasjonale indikatorer er hentet fra 2025-rapportene som er lenket i visningen.
- [HK-dir, DBH 225](https://dbh-data.dataporten-api.no/Tabeller/bulk-csv?rptNr=225) gir årsverk fordelt på ansettelsesform per 1. oktober for 21 universiteter og høyskoler i 2025.

Bemanningseffekten bruker startårets KPI-justerte lønn uten overtid per avtalt årsverk. Endret reell lønn per årsverk multipliseres med antall årsverk i sluttåret. Dette siste leddet omfatter også stillingsmiks og etterbetaling. Det kan ikke tolkes som et individuelt lønnstillegg. Bidragene gjelder hele virksomheten. En post kan finansiere flere virksomheter, og én virksomhet kan ha flere poster.

Bygg bemanningsdata separat med Python 3.10+, openpyxl og curl. Kjør `python tools/workforce.py` og deretter `python tools/bundle.py` fra roten. Råfiler og mellomresultater gjenbrukes i `staffing/` og `inputs/`. Kjør fra en ren kopi for å hente alt på nytt. Test med `node test.mjs`.


## Slik undersøker du et beløp

1. Velg utgifter eller inntekter, deretter budsjett eller årsregnskap. Velg to år og faste eller løpende kroner.
2. Åpne et kapittel for å se hvilke poster som trekker opp og ned. Søkefeltet «Åpne en post» omfatter også koder som bare finnes i regnskapet eller delåret.
3. Velg et år i grafen. «Til regnskapet» viser opprinnelig ramme, endringer i løpet av året, endelig budsjett og faktisk beløp. Virksomhet og artskonto viser to fordelinger av samme sum.
4. Bruk «Sammenlign poster» for å tegne to kurver. Eksporter én post over alle år eller den filtrerte oversikten som CSV.

| Undersøkelse | Eksempel |
| --- | --- |
| Har en budsjettøkning gått til ny aktivitet? | Se 732.76 mot 732.72 i 2026–2027. Forslaget flytter 11,06 mrd. kr fra basis til aktivitetsbasert finansiering. [Helse- og omsorgsdepartementet](https://www.regjeringen.no/no/dokumenter/prop.-1-s-20262027/id3175316/?ch=2#kap4-p464) |
| Ble det brukt mer enn planlagt? | I 2025 økte rammen for 1700.79 fra 17,006 til 41,233 mrd. kr. Regnskapet på 41,227 mrd. kr lå litt under den endelige rammen. [Statsregnskapet](https://www.regjeringen.no/no/dokumenter/meld.-st.-3-20252026/id3157098/?ch=7) |
| Hvor mye gikk til lønn? | Se 440.01 i 2025 og åpne fordelingen på artskontoer. Se også hvilke kontoer som driver endringen over tid. |
| Gjelder samme nummer samme ordning? | 2670.72 gjaldt ventetillegg i 2010 og inntektspensjon fra 2017. Sammenlign hele kapittel 2670. |

## Datagrunnlag per 27. desember 2026

- Stortingets [vedtatte budsjetter](https://www.stortinget.no/no/Saker-og-publikasjoner/Statsbudsjettet/Vedtatt-budsjett/) fra 2010 til [2027](https://www.stortinget.no/globalassets/pdf/budsjettsiden/statsbudsjettet-2027/saldert-budsjett-2027.pdf) gir 28 291 budsjettlinjer.
- Meld. St. 3 fra 2010 til 2025 gir 28 689 regnskapslinjer. Beløp i tusen kroner er omregnet til kroner.
- [DFØ](https://statsregnskapet.dfo.no/last-ned) gir virksomhet og artskonto fra 2014 til 2025 og en egen visning for januar–oktober 2026. DFØ viser hvem som førte pengene. Sluttmottaker og faktura kan normalt ikke identifiseres. Negative bidrag beholdes.
- [SSBs KPI](https://www.ssb.no/priser-og-prisindekser/konsumpriser/statistikk/konsumprisindeksen) måler husholdningenes kjøpekraft. [SSBs anslag](https://www.ssb.no/nasjonalregnskap-og-konjunkturer/konjunkturer/statistikk/konjunkturtendensene) for 2026 og 2027 er 3,2 og 2,8 prosent. Faste beløp beregnes som årets verdi multiplisert med sluttårets indeks og delt på årets indeks.
- [Kilderegister](tools/sources.json) og [departementenes forslag](tools/proposals.json) gir lenkene som hører til hvert år. Proposisjonene beskriver regjeringens forslag. Stortinget kan ha vedtatt andre beløp.

4 081 ulike koder er koblet etter kapittel og post. Navneendringer og opphold i tidsserier utløser varsler. Endringer i ansvar og organisering kan også skje uten navneendring. Manglende observasjoner gir ingen beregnet vekstrate. Hovedvisningen holder post 90–99 og kapitlene 2440, 2442, 2800, 5440, 5507, 5508, 5509, 5685 og 5800 utenfor. Velg «Alle poster» for å inkludere dem.

Hver post har en beregnet forklaring når tallgrunnlaget tillater det. Nøkkelord og lenker til 26 113 treff på kode og år i forslagene er automatisk hentet ut. Kommentarer for 278 koder i 2018–2026 og særskilte historiske hendelser er lagret separat. Et teksttreff er et spor å undersøke. En bestemt årsak er ikke dokumentert for alle endringer.

## Kontroll og oppdatering

- Kjør `node test.mjs` med Node 20 eller nyere. Testen leser de samme komprimerte filene som nettleseren, kontrollerer summer, regnskapsavvik, KPI, tidsseriebrudd og hver DFØ-fordeling.
- Kjør `python tools/bundle.py rapport.html` for én frakoblet fil. Bruk Python 3.10 eller nyere.
- For å bygge data på nytt, kjør `python ../tools/rebuild.py` fra en ny mappe `.cache` i prosjektet. Dette krever curl og pdftotext fra Poppler. Kildene er flere hundre offentlige filer. Nedlastede filer gjenbrukes.
- Uttrekket er et datert øyeblikksbilde. DFØ erstatter den løpende årsfilen. Kontrollen vil avvise en ny periode før datoer, testverdier og omtale er oppdatert. En nøyaktig gjenskaping krever den opprinnelige januar–oktober-filen. De ferdige aggregerte tallene ligger i Git.
- PDF-leseren kontrollerer hvert kapittel og begge budsjettsider mot publiserte summer. Den korrigerer en feilgruppert tallstreng i 2015. Årsregnskapets avrundingsavvik er maksimalt 22 000 kr i årssummene og inntil 4 000 kr per kapittel. Regnskapsfordelingene fra DFØ er kontrollert med toleranse på 1 000 kr per kode.
