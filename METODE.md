# Kontrollregler og data

[Pengestrømmer, kostnadsdrivere, statistiske avvik og dokumenter](SPOR.md)

[Åpne revisjonsoversikten](https://komheim.github.io/Statsbudsjett-sammenligning/#revisjon) · [Gjennomføring og restanser](STATUS.md)

En observasjon er et spørsmål som kan undersøkes. Et dokumentasjonsgap gjelder det publiserte datasettet. Undersøkelser av årsak, lovlighet og mulige besparelser krever mer dokumentasjon. Regler og terskler er prosjektets egne valg. Ingen funn oppgraderes automatisk til «dokumentert revisjonsfunn».

## Grunnlag og sporbarhet

- [DFØ](https://statsregnskapet.dfo.no/last-ned) leverer månedstall fra 2016 i denne analysen. Tallene viser bokføring. Registrert virksomhet kan være en annen enn mottaker. Utvalget følger virksomhetene i bemanningspanelet. Virksomheter uten kobling til dette panelet får ingen vurdering.
- Kontantdrift er summen i øre av konto 400–469 og 500–799 på poster merket «Utgifter til drift». Statens pensjonskasse er avgrenset til kapittel 2470. Beløp med motsatt fortegn beholdes. Hvert kontantår avstemmes mot separat beregnet driftsbeløp i resultatpanelet med maksimalt 50 øre i avrunding. Disse beregningene har samme primærkilde. I tillegg kontrollerer `test.mjs` fordelingene mot Meld. St. 3 på postnivå.
- Periodisert drift (SRS) bruker konto 400–799 og supplerer de kontantbaserte målingene for andre virksomheter. Ingen summering av to prinsipper for samme virksomhetsår. Egne overføringsposter holdes utenfor driften. Samlet brutto drift er ikke et konsolidert offentlig regnskap. Internhandel kan forekomme.
- [SSB KPI](https://www.ssb.no/priser-og-prisindekser/konsumpriser/statistikk/konsumprisindeksen) har 2025 som referanse. Realbeløp = nominelt beløp × 100 / årsindeks. Anslagene for 2026 og 2027 ligger i `tools/pack.py`. Samme årsindeks brukes for alle måneder. KPI måler husholdningenes priser og fanger ikke alle endringer i lønn og innkjøpspriser.
- Stortingets salderte budsjetter og Meld. St. 3 knyttes sammen på år, kapittel og post. Se [kildeoversikt](tools/sources.json). Resultater er hentet fra [virksomhetskilder](tools/mandates.json), DBH, Statsforvalteren og Stortinget via [resultatbygget](tools/results.py). Karakterer brukes ikke som effektmål i kontrollene.
- Kommunekoder følger [SSB Klass](https://www.ssb.no/klass/klassifikasjoner/131). En entydig endring av kode kan følges tilbake. Delinger og sammenslåinger stopper historikken. Mindre grensejusteringer og umerkede oppgaveendringer er mulige.
- Kontaktforslag fra [Enhetsregisteret](https://data.brreg.no/enhetsregisteret/api/dokumentasjon/no/index.html) bruker organisasjonsnummer eller kommunekode og organisasjonsform KOMM. For budsjettposter foreslås største positive regnskapsfører i siste observasjonsår. Bekreft riktig dokumenteier. Utkast redigeres lokalt og sendes aldri av nettstedet.

## Åtte kontroller

| Kontroll | Utløsende kriterium | Beløpet som vises |
|---|---|---|
| Desember | Desemberandel minst 2 prosentpoeng over medianen i de fem foregående årene, robust z ≥ 3,5 | Desemberutgift minus medianandel × årets drift |
| Konsulenter | Konto 670–673 minst 10 % av drift i hvert av tre år, minst 1 mill. kr siste år | Siste års konsulentutgift. Konto 674 inngår ikke i telleren |
| Budsjettløft | Minst 25 % vekst fra median av tre tidligere år og minst 20 % over i de to påfølgende. Alle tre år minst 10 mill. kr over | Siste salderte beløp minus referanse, faste priser |
| Delår | Mer enn 15 % og 10 mill. kr realvekst mot samme måneder året før | Differanse i 2025-kroner |
| Aktivitet per krone | Realvekst i drift over 5 % og alle brukbare volummål falt mer enn 5 % per driftskrone | Økt drift i 2025-kroner |
| Manglende mål | Sammenlignbar drift, ingen sammenlignbare resultatmål | Virksomhetens drift |
| Bare aktivitetsmål | Sammenlignbar drift og bare volummål | Virksomhetens drift |
| Institusjonsomsorg | Kr/døgn over 115 % av medianen og over intervallgrensen, minst tre kvalitetsreferanser | Samlet brutto drift på funksjon 253 |

Desember og konsulentbruk testes i rullerende vinduer til og med 2025. Tall utenfor de relevante årgangene inngår ikke. Sammenhengende kontantdata, samme navn, positiv årssum og ingen negative eller manglende månedssummer kreves også for delår. En nullpost med faktisk bokføring kan inngå. Robust z = 0,67448975 × avvik / median absoluttavvik om medianen. Ved null spredning gis ingen skår. Denne kontrollen tar høyde for normal desemberprofil. Fakturadato og opptjeningstid er ikke tilgjengelig. Varslene er regelbaserte og har ingen tilordnet sannsynlighet for feil.

Delår utelater enheter uten førårshistorikk tilbake til to år før siste periode. For 2026 er også Forsvaret og Forsvarsmateriell utelatt på grunn av [F25](https://www.regjeringen.no/no/dokumenter/prop.-1-s-20262027/id3175722/?ch=2#kap3-p362), samt DSS som følge av mulig oppgaveendring mot DIO. Tall og advarsel vises på virksomheten. Regelen dekker ikke alle omorganiseringer.

Budsjettesten krever seks sammenhengende år med samme kapittel- og postnavn, positiv saldert utgift og tilgjengelig regnskap. Post 90–99, inntekter og kapitlene 2440, 2442 og 2800 utelates. Bare siste treff per kode vises. Intensjon, varighet utover tre år og bortfall av opprinnelig behov må undersøkes separat.

Produktivitet i staten er her volum delt på hele virksomhetens realdrift i millioner. Begge volum må være positive, enheten kan ikke være en indeks. Det minste relative fallet vises ved flere mål. Arbeidsmengde, utkontraktering og kvalitet kan variere. Dette gir ingen kostnadsfordeling på enkelttjenester. Manglende data utløser aldri lav karakter. Sammenligningen gjelder 2024–2025.

## Kommunal sammenligning

[12367](https://www.ssb.no/statbank/table/12367/) gir brutto driftsutgifter i tusen kroner. Døgnkostnaden er funksjon 253 × 1 000 / oppholdsdøgn fra [12292](https://www.ssb.no/statbank/table/12292/). Lokaler på 261 er utelatt. Positive beløp og døgn kreves. Foretaksorganisering, pleietyngde og geografi kan påvirke tallene.

Avstanden i 2025 er summen av fire kvadrerte ledd. For befolkning og døgn brukes logaritmen med grunntall 2 av forholdstallet delt på 1,5. Differansen i andel 80+ deles på 3 prosentpoeng og andelen korttidsdøgn på 15. Manglende variabler og absolutte ledd over 1 utelukker sammenligning. Nærmeste 15 velges uten kommunen selv. Færre enn fem gir ingen median. Intervallet bruker 2,5- og 97,5-persentil av 1 000 medianer med tilbakelegging og kommunekode som frø. Det viser følsomhet for sammensetningen av valgt gruppe.

Laveste observerte døgnkostnad vises når minst tre referanser ligger minst like høyt på både legetimer per uke per beboer ([12209](https://www.ssb.no/statbank/table/12209/)) og andel langtidsbeboere vurdert av lege ([12293](https://www.ssb.no/statbank/table/12293/)). Dette er en lokal referanse. De to oppfølgingsmålene er ingen samlet kvalitetsvurdering. Analysen beløpsfester ingen effektiviseringsgevinst.

## Hypoteser

Åtte tjenestemål krysses med to typer kostnad, brutto drift og lønn. Se variabelkoder i [audit_stats.py](tools/audit_stats.py), [services.py](tools/services.py) og [municipal.py](tools/municipal.py). KOSTRA 12362 brukes for barnehage og skole, 12367 for helse og 11805 for befolkning.

1. Test samvariasjon mellom prosentvis realendring per innbygger og differansen i hvert tjenestemål. Bare komplette par med positive beløp inkluderes. Minst 60 kommuner og variasjon i begge mål kreves.
2. Bruk marginale gjennomsnittsranger og trekk fra gruppemiddelet innen fire grupper av innbyggertall i startåret. Grensene er 5 000, 20 000 og 50 000. Beregn korrelasjon mellom sentrerte ranger.
3. Stokk den ene variabelen innen gruppene 5 000 ganger. Tosidig p er (1 + minst like ekstreme utfall) / 5 001. Benjamini–Yekutieli korrigerer for samtlige 16 tester per periode. En utelatt test teller som p = 1 ved korreksjonen.
4. Vis tilnærmet 95 % intervall fra 1 000 stratifiserte parvise bootstrap-utvalg av de transformerte rangene. Følsomhet beregnes uten kommuner under 5 000 innbyggere. Frø = 100 × startår + løpenummer fra null.
5. Første periode er 2022–2023, kontrollperioden er 2024–2025. Begge må ha korrigert p ≤ 0,05 og samme fortegn. Gjentatte kommuner betyr at periodene ikke er uavhengige. Regionale sjokk, alder, tjenestemiks, behov og forsinket effekt kan påvirke resultatene. Ingen årsaksvirkning eller økonomisk gevinst estimeres.

## Reproduksjon og kontroll

Bruk Python 3.12, NumPy 2.3.5, curl og Node 22. Kjør fra prosjektroten.

```sh
python -m pip install numpy==2.3.5 playwright==1.55.0
python tools/audit.py --refresh
python tools/bundle.py
python tools/facts.py
node test.mjs
python tests/test_audit.py
python -m playwright install chromium
python tests/browser.py
```

Sett CHROME til en installert Chrome-binærfil for å bruke den. Uten `--refresh` gjenbrukes lokale filer. DFØ-arkiver kan leses fra DFO_DIR. Kilde- og kodehashene i revisjonsfanen identifiserer uttrekket. DFØ erstatter løpende filer, så identisk nyinnlesning krever samme råfiler. Den komprimerte presentasjonen i Git inneholder publiserte observasjoner, referanser og aggregerte serier.

Under `.cache/audit` ligger månedsfakta fordelt på virksomhet, kapittel, post og artskonto i øre. `facts.csv.gz` samler mål og kroner med status, historiske koder og kilde. `updated` gjelder uttrekket. `real_2025` er utfylt for kronebeløp. Filtrer på ett målenivå om gangen. Års-, måneds-, post- og artsbeløp overlapper. Kommune-ID viser dagens kode, geografi viser koden i måleåret.

Se [status](STATUS.md) for automatisering og gjenstående arbeid.
