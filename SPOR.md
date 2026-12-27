# Slik undersøker du kontrakter, kostnader og mål

[Åpne pengestrømmer](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/strom) · [Grunnlag for regnskap, KPI og virksomheter](METODE.md) · [Status](STATUS.md)

Versjonen fra 28. desember 2026 omfatter fire nye analyser. Filtrene omfatter et utvalg av det hver kilde observerer. En organisasjon kan ha flere roller. Åpne avtalen, dokumentet eller regnskapsposten før du trekker en konklusjon.

## 5. Pengestrømmer

Velg kilde og år. Klikk på et navn i figuren for å se motpartene. Velg en rad for originalkilden, identifikatorer, tilknyttede virksomheter og et redigerbart innsynsutkast. Utkast lastes ned lokalt. CSV og JSON omfatter alle treff i gjeldende utvalg, også radene som ikke er åpnet. Visningen begrenser figuren til seks motparter med størst beløp. Bredden følger nominelt beløp. År er kunngjøringsår eller budsjettår.

| Kilde | Grunnlag og avgrensning |
|---|---|
| [TED](https://ted.europa.eu/) | Søk på norsk kjøper, resultat og kunngjøringsår 2024–2026. Første uttrekk omfattet 10 023 kunngjøringer. Beløpet er resultatverdien for kunngjøringen, i NOK. Vi krever én kjøper, én vinner, én vinnende del, entydig avtaleform og beløp over én krone og under 90 000 milliarder. Den øvre grensen er en teknisk presisjonskontroll. Norske numre må ha ni sifre og gyldig kontrollsiffer. Gjentatte prosedyre- eller kunngjørings-ID-er, endringsmeldinger og identifiserte tidligere versjoner utelates. Også reelle delkontrakter og avrop kan da falle bort. Rammeavtaler har eget utvalg. |
| [Doffin](https://www.doffin.no/data) | 4 448 resultatkunngjøringer i 2025 i første søk. Bare eksplisitt «ikke sendt til TED» og én kjøper med gyldig nummer beholdes. Avlysning eller manglende kontraktsinngåelse merkes særskilt. Søkefeltet for anslått verdi brukes ikke som tildeling. Ingen verdi eller vinner er tilordnet. |
| [Tilskudd.no](https://tilskudd.lottstift.no/nokkeltall) | Begge ark i uttrekkene for 2025 og 2026. Én rad må være på minst én million kroner og ha gyldig mottakernummer. Rad-ID angir år, ark og rad i den aktuelle filversjonen. Verifiser ordning, mottaker og beløp hvis originalen har endret rekkefølge. Tilskuddsforvalter kobles ved likt normalisert navn til etat eller registerkontakt. Dette er en svakere kobling enn mottakerens oppgitte nummer. Ellers beholdes en separat navnenøkkel. Merket viderefordeling og uavklarte viderefordelinger i ark 2 utelates fra diagram og konsentrasjon. |
| [Enhetsregisteret](https://virksomhet.brreg.no/) | Direkte lenker på organisasjonsnummer og eksisterende kontaktregister. Gyldig kontrollsiffer bekrefter ikke at oppgitt mottaker er korrekt. Konserntilhørighet er ikke konsolidert. |

Ingen summering mellom kildene eller mellom kontraktsverdi, ramme, tilskudd, bevilgning og bokførte beløp. Koblingen til regnskapet følger virksomheten, ikke bilaget. Enkelte innkjøpere handler på vegne av flere. Ikke tolk hele beløpet som belastning på kommunens eget budsjett. Ved flere år vises nominelle beløp samlet. Manglende treff kan skyldes rapportering, filtrering eller navneendring.

- For hver kilde, avsender og år beregnes mottakerandel som mottakerens beløp delt på summen i utvalget. HHI er 10 000 ganger summen av kvadrerte andeler. Tabellen krever fem rader. Tekstsøk velger hvilke avsenderår som vises. Andelene beregnes før søket. Filteret bruker minst 50 prosent etter avrunding til to desimaler. HHI beskriver utvalget og kan ikke alene brukes til å fastslå markedsmakt.
- Gjentakelse krever minst to treff med samme CPV-kode, kjøper, vinner, avtaletype og år. Flere avsendere teller forskjellige avsendere i valgt kilde og periode. Mulig overlapp krever likt normalisert tiltaksnavn på minst 18 tegn, samme år, samme mottaker og forskjellige forvaltere. Samfinansiering kan være planlagt.
- Navn normaliseres til små bokstaver og norske bokstaver eller tall. Prosjekttitler følger kilden, ofte på engelsk. Ingen identifisering av reelle rettighetshavere.

## 6. Kostnadsdrivere

[Åpne analysen](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/kostnad). Reell drift, avtalte årsverk og konsulentutgifter følger [grunnmetoden](METODE.md). Årstallene er justert med SSBs KPI til 2025-kroner. For 2023–2025 kreves komplett kontantregnskap, stabilt navn, samme SSB-kode, positiv drift og avtalte årsverk, minst 50 ansatte og tilgjengelige lederdata alle tre år. Enheter med eksisterende varsel om oppstart eller endret organisering er utelatt. Uoppdagede endringer kan fortsatt gi utslag.

| Kontroll | Beregning |
|---|---|
| Lederandel | Ledere delt på ansatte. Minst ett prosentpoeng vekst og tre flere ledere fra 2023 til 2025. En leder kan også utføre operative oppgaver. |
| Konsulenter og årsverk | Minst 20 prosent og én million kroner mer på konto 670–673, og minst fem prosent flere avtalte årsverk. Vekst fra null må oppfylle beløpsgrensen. Sier ikke om kompetansen overlapper. |
| Fallende aktivitet | Alle de tilgjengelige positive volummålene i begge år faller mer enn fem prosent fra 2024 til 2025 uten at reell drift faller. Oppgavemiks og nye forpliktelser kan endres. |
| Vikarbyrå | [NSF og Zynk](https://www.nsf.no/artikkel/fall-i-vikarutgifter-i-kommunene) via kommunedelen. Innleie av sykepleiere fra private byråer i 2024 og 2025. Minst én million kroner og 20 prosent vekst, eller minst én million fra null. Manglende svar utelates. Vekst kan skyldes pris, flere timer eller begge. Per innbygger benytter folketall for 2025. |

Grensene er valgte undersøkelseskriterier. Ledelse er ikke et mål på alle administrative årsverk. Vikarbyrå dekker ikke egne vikarer. Det er ikke beregnet en besparelse ved fast ansettelse.

## 7. Statistiske avvik

[Åpne modellene](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/monster).

1. Endringer fra 2023 til 2025 i reell drift og avtalte årsverk måles i prosent. Lederandel og konsulentandel måles i prosentpoeng. Hver kolonne skaleres med 0,67448975 ganger avstand fra median delt på median absolutt avvik. Ingen imputering. Manglende spredning stopper kjøringen.
2. Isolation Forest med 300 trær og Local Outlier Factor med henholdsvis 10 og 20 naboer beregnes på de fire variablene. Persentil er andel skårer mindre enn eller lik den aktuelle avviksskåren. Minst 95 i alle tre kjøringer gir et felles signal. Det er to metoder og to valg av nabolag, ikke tre uavhengige tester. Resultatet påvirkes av hvem som inngår. Det er ingen p-verdi eller vurdering av tjenestekvalitet.
3. For komplette serier av reell kontantdrift 2016–2025 velges bruddåret med størst reduksjon i samlet absolutt feil mot medianen, minst tre år på hver side. Ved lik forbedring velges siste år. Krever minst 50 prosent mindre feil og minst 15 prosent nivåforskjell. Kontrollene er beskrivende. Testfamilier med p-verdier i den separate hypotesemodulen følger korreksjonen i grunnmetoden.
4. Balansert panel med positive reelle konsulentkjøp og årsverk og stabil identitet 2019–2025. Regresjon av logaritmen til årsverk mot logaritmen til reelle konsulentkjøp. Faste effekter for år og virksomhet fjernes ved dobbel sentrering. Usikkerhet er 2,5- og 97,5-persentil av 999 trekk av hele virksomhetsserier med tilbakelegging. Tilfeldighetsfrø 42. Sensitivitet vises for 2019–2023 og 2024–2025. Enheter med nullkjøp mangler. Tidsvarierende oppgaver, felles sjokk og omvendt årsak kan påvirke resultatet. Ingen kausal tolkning.

## 8. Mål og resultater

[Kontrollerte sammenligninger](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/leveranse) og [dokumentsøk](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon/kilder) har ulik bevisverdi.

- Et kontrollert uttrekk leser navngitte tabeller og tekstmønstre i seks PDF-er med sidetall og SHA-256. Endrede mønstre stopper byggingen. Vegvesenets tildelingsbrev side 38 krever rapportering. Årsrapporten side 146 inneholder indeksert styringsramme P50 og sluttkostnad. Rapportert avvik beholdes selv om de avrundede kolonnene gir en annen differanse på opptil én million. Side 141 gir kontrollsummen. P50 er ikke en øvre kostnadsgrense.
- For Skatteetaten og politiet brukes mål og faktiske utfall i samme årsrapport. NAV P4 viser påløpt beløp mot ramme. Riksrevisjonens tabell 7 oppgir rapporterte gevinster og mangler tall for politiet. Manglende mål og resultater forblir tomme.
- Dokumentregisteret følger PDF-ene bak eksisterende resultatmål og to supplerende kilder. Tekstlaget leses med Poppler. Søk i sju ordgrupper gir sidetall, også i innholdsfortegnelser. Ikke OCR. Lenker, tema, dokumenthash og lesefeil kan eksporteres. Ingen automatisk konklusjon knyttes til et søketreff.

## Reproduksjon og oppdatering

Bruk Python 3.12, Poppler og versjonene i [arbeidsflyten](.github/workflows/audit.yml). Kjør fra prosjektroten på et bestemt Git-innsjekk. De publiserte datafilene og kodeversjonen er fasit for det aktuelle uttrekket. Eksterne kilder kan bli revidert. Råfiler mellomlagres i .cache/trace og ligger ikke i Git. TED-hash gjelder lagrede søketreff uten lenkefelt, Doffin-hash gjelder valgte felter, øvrige filhasher gjelder originalfilen.

```sh
python tools/flows.py
python tools/delivery.py
python tools/evidence.py
python tools/patterns.py
python tools/bundle.py
python tests/test_trace.py
python tests/browser.py
```

GitHub Actions kjører tester ved endring og har en ukentlig oppdatering. Med --refresh hentes TED og Tilskudd for 2026 og de seks kjernedokumentene på nytt. Andre år, Doffin 2025 og øvrige dokumenter brukes fra mellomlager når de finnes. Fjern aktuelle filer for ny innhenting. År etter 2026 må åpnes eksplisitt i koden. Nye definisjoner og reviderte tabeller krever gjennomgang. Publisering forutsetter vellykket kontroll og synkroniserte grener.
