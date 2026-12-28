# Effektivitet, alternative kostnader og scenarioer

[Åpne analysene](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/) · [API og arkiv](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#data) · [Status](STATUS.md)

Et avvik fra en modell er en grunn til å undersøke tjenesten nærmere. Det gir ingen garanti for at kostnader kan reduseres uten konsekvenser. Modellene gjelder forskjellige utvalg som kan overlappe. Ikke summer beløpene på tvers av modellene.

## Datalagring på GitHub

GitHub Pages leverer statiske sider og JSON. GitHub Actions henter og behandler data. Git lagrer versjonene. GitHub Releases inneholder det komprimerte arkivet. Ingen ekstern applikasjonsserver, database eller tjeneste er nødvendig for å vise tallene. Offentlige etater er fortsatt kilder og eksterne lenker går til dem. Ingen klientnøkler, innlogging eller lagring av egne scenarioer på en server.

Analysedelen laster inn ett område om gangen. Kommunesiden trenger en liten indeks og filen for valgt kommune. Revisjonsdata på den opprinnelige siden lastes når de åpnes. Den opprinnelige siden laster fortsatt felles datasett for budsjett, regnskap og tjenester ved oppstart. Ved lokal bruk fra en utpakket prosjektkopi lastes en komprimert reservefil i analysevisningen. Adresser med emneknagg kan deles. Kode 1506 er standardeksempel.

| Sti under [API-roten](https://komheim.github.io/Statsbudsjett-sammenligning/api/index.json) | Innhold |
|---|---|
| [kommuner/1506/2025.json](https://komheim.github.io/Statsbudsjett-sammenligning/api/kommuner/1506/2025.json) | Kommunekode i 2025, historiske koder, utgifter i kr, døgn, oppfølging, utvalg og vekter |
| [virksomheter/889640782/2025.json](https://komheim.github.io/Statsbudsjett-sammenligning/api/virksomheter/889640782/2025.json) | Organisasjonsnummer, måleserier med kilder og grunndata for driftskostnader i kr |
| [statsregnskap/2025.json](https://komheim.github.io/Statsbudsjett-sammenligning/api/statsregnskap/2025.json) | Årsfiler 2010–2025 med sekssifret kapittel og post. Felt r er regnskap i kroner, b er saldert budsjett |
| [universiteter.json](https://komheim.github.io/Statsbudsjett-sammenligning/api/universiteter.json) | Driftskostnad i kroner, studiepoeng og publiseringspoeng i denne rekkefølgen |
| [norden.json](https://komheim.github.io/Statsbudsjett-sammenligning/api/norden.json) | Kildeforespørsler, datostempler og Eurostats statusflagg per serie |
| [historikk.json](https://komheim.github.io/Statsbudsjett-sammenligning/api/historikk.json) | Kostnadsbaner i 2025-kroner, personserier og utvalg |
| [scenario.json](https://komheim.github.io/Statsbudsjett-sammenligning/api/scenario.json) | Grunnlag for reduksjoner i kroner. Underkatalogen grunnlag viser radene bak hver gruppe |

Indeksfilen inneholder SHA-256 per endepunkt. Versjons-ID er de første 16 heksadesimale tegnene i hash av sortert filoversikt. [Utgivelsene](https://github.com/KomHeim/Statsbudsjett-sammenligning/releases) knytter hver pakke til en Git-versjon. Arkivets manifest dokumenterer filkontroller og forskjeller fra forrige sammenlignede innsjekk. Første versjon har ingen tidligere indeks. En endret hash viser at filen er endret. Den sier ingenting om årsaken. Last ned arkivet og SHA256SUMS sammen og kjør sha256sum -c SHA256SUMS før utpakking.

Arkivet inneholder normaliserte Parquet-filer per år, statiske API-filer, komprimerte datagrunnlag fra prosjektet og Eurostat-uttrekk. Dokumenter og andre råfiler som ikke ligger i Git, er ikke langtidsarkivert. I DuckDB kan du undersøke det utpakkede arkivet slik.

```sql
SELECT year, sum(value) AS kroner
FROM read_parquet('facts/year=*/*.parquet', hive_partitioning=true)
WHERE entity_id = 'state' AND measure = 'outturn'
  AND chapter = '0605' AND post = '01' AND unit = 'NOK'
GROUP BY year ORDER BY year
```

Hold måned, år, post, kontotype og indikator adskilt. Tabellen inneholder både aggregater og underliggende målinger. Det samme beløpet kan opptre i flere perspektiver.

## Effektivitetsfront

[Kommuner](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#kommune/1506) · [Universiteter](https://komheim.github.io/Statsbudsjett-sammenligning/analyse/#universitet)

Vi beregner en innsatsorientert DEA med variabelt skalautbytte og ekstern referanse. Minimer vektet kostnad med ikke-negative vekter som summerer til én. Begge vektede indikatorer må være minst på valgt enhets nivå. Egen enhet er utelatt. Resultatet vises bare når minst åtte andre enheter har data og det finnes en gyldig løsning. Modellen er implementert med SciPy og HiGHS.

- For institusjonsomsorg er innsatsen brutto utgift på funksjon 253 per oppholdsdøgn. Resultatkravene i modellen er legetimer per uke per beboer og prosent langtidsbeboere vurdert av lege. Begge måler oppfølging. SSB-tabellene 12367, 12292, 12209, 12293 og 11805 ligger til grunn. De inntil 15 nærmeste kommunene velges etter innbyggertall, 80+, volum og andel korttidsdøgn med grensene i [grunnmetoden](METODE.md). Utelat kommuner med manglende indikatorer. Utgifter per døgn gjør sammenligningen uavhengig av samlet volum innenfor denne gruppen. Pleiegrad, reiseavstander og samlet tjenestekvalitet gjenstår.
- For universiteter er innsatsen periodisert driftskostnad fra DFØ. Resultatkravene er avlagte studiepoeng og publiseringspoeng fra DBH. Studentenes vurdering vises separat. Forskningsinfrastruktur, studiemiks, kapasitet og nasjonale oppgaver varierer betydelig. Ikke bruk dette lille utvalget som rangering av universitetskvalitet.
- Score er laveste av 1 og referanse delt på faktisk kostnad. Beregnet avstand er faktisk årskostnad ganger én minus score. Ingen høyere kostnad tilordnes et effektivt ytterpunkt. Manglende gyldig referanse gir tom verdi. En følsomhetsanalyse tar ut én enhet med positiv vekt om gangen. Utenforliggende utfall markeres. Dette intervallet er ingen konfidensgrense.

## Alternative kostnader

- **Produktivitet 2010–2025.** Faktisk driftsutgift i 2025-kroner delt på (1 + valgt rate) opphøyd i antall år etter 2010. Dette er ekstra forbedring relativt til observert kostnadsbane for postene 01–29 innenfor [prosjektets avgrensning](METODE.md). Endringer i oppgaveportefølje og måten utgifter føres på kan prege tidsserien.
- **Fast døgnpris.** Bruk hver kommunes KPI-justerte 2017-pris multiplisert med årets observerte døgn og summer for kommuner med data i alle år. Serien starter ved samme verdi som regnskapet.
- **Tilnærming til referansen.** Beregn egne referansegrupper og DEA for hvert år. Bruk bare kommuner som kan sammenlignes alle årene 2021–2025. Reduser den observerte avstanden med henholdsvis 0, 25, 50, 75 og 100 prosent i en illustrativ bane. Referansekommunene kan variere mellom årene.
- **Ledere.** For hver av de 80 virksomhetene i [kostnadsanalysen](SPOR.md) brukes forholdet mellom antall ledere og øvrige ansatte i 2023 på senere antall øvrige ansatte. Antall personer kan ikke uten videre omregnes til kostnader eller avtalte årsverk.

Årlig forskjell er observert verdi minus alternativet. Akkumulert forskjell summerer årlige avvik uten renter. Dokumentasjon av enkeltgevinster og varighet av krisetiltak er foreløpig for begrenset til å lage samlede årsbaner.

## Norden

[Eurostat COFOG](https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table) gir offentlige utgifter i S13, TE, etter formål. Andel av BNP hentes direkte. Kjøpekraft per innbygger beregnes som utgift i nasjonal valuta multiplisert med forholdet mellom BNP i PPS og BNP i nasjonal valuta, delt på folketallet i nasjonalregnskapet. Millioner og tusen omregnes til enheter. Årene går fra 2000 der kildene tillater det. Kjøpekraftsstandard i løpende priser er egnet til sammenligning mellom land innen året. Dette er ikke en prisindeks for den enkelte tjeneste.

Referansen er uvektet median av alle tre naboland. Ingen beregning gjøres hvis ett av dem mangler. Hypotetisk norsk beløp er faktisk norsk utgift multiplisert med forholdet mellom median og norsk PPS per person. Hovedfunksjoner og underfunksjoner som politi og transport overlapper. Lønn i næring O er D11 i PPS delt på ansatte, ikke fulltidsårsverk. Næring O omfatter også forsvar og obligatorisk trygd. De øvrige indikatorene er kontekst og er ikke brukt til å justere kostnadene. Ventelistetallene måler udekket behov oppgitt av innbyggerne, ikke antall dager til behandling.

## Budsjettmodell

Seks alternative mål fra 25 til 800 milliarder kroner. Alle kutt settes av brukeren og starter på null. Beløpsgrunnlaget fra statsregnskapet 2025 er uendret i realverdi i opptil 20 år. Omstilling og bortfall av inntektsskatt starter også på null. En følsomhet på 10 prosent er et justerbart eksempel.

| Gruppe | Avgrensning |
|---|---|
| Konsulenter | Post under 30, konto 670–673 |
| Andre kjøp og leie | Post under 30, konto 630–669 og 680–699 |
| Lønn | Faste, midlertidige og overtid på drifts­poster for kontantførte virksomheter med positiv lønn og årsverk i utvalget. Konto 500–503, 505–506, 510–513 og 515–516 |
| Investeringer | Post 30–49 |
| Kommuneforvaltningen | Post 60–69 |
| Andre overføringer | Post 70–89, også ytelser og tilskudd |

Utgiftspostene bruker samme avgrensning som statsbudsjettvisningen. Refusjoner i de valgte kontoene følger med. Staten er perspektivet. Beløp som flyttes til kommuner eller andre mottakere kan innebære kostnader der. Ingen DEA-avvik, kontraktsverdier eller tilskuddsfiler er lagt til som en separat innsparing.

Brutto er summen av valgte prosenter ganger hver base. Årlig netto trekker fra antatt inntektsskatt på redusert lønn. Første år trekkes også omstillingskostnaden som andel av brutto. Netto etter t år er årlig netto ganger t minus denne engangskostnaden. Lav og høy bane skalerer årlig netto med valgt følsomhet. Årsverk antas redusert i samme forhold som lønn. Kapasitetsendring er gjenværende andel årsverk ganger produktivitetsfaktor minus én. Endret produktivitet gir ikke automatisk ytterligere budsjettkutt. Andre inntektsvirkninger, endringer i ledighet, kvalitet og faktisk gjennomførbarhet er ikke modellert.

## Bygg og kontroll

Se [arbeidsflyten](.github/workflows/audit.yml) for versjoner og komplett rekkefølge. Kjør fra roten med Python 3.12 og Node 22.

```sh
python tools/lab.py
python tools/bundle.py
python tools/facts.py
python tests/test_lab.py
node tests/lab.mjs
python tests/lab_browser.py
python tools/archive.py
```

Ved ukentlig oppdatering henter lab.py --refresh nye Eurostat-uttrekk. Årlige kilder fra andre deler av prosjektet følger tidligere rutiner. Årstall for referanseår, KOSTRA og DBH endres først etter kildekontroll. Ved feil i tester eller avstemming publiseres ingen nye analysefiler. Datapakkene bygges i DuckDB med Zstandard-komprimering og kontrolleres ved tilbake­lesing. GitHub Actions publiserer arkivet ved relevante endringer. Det er ikke satt opp betalt infrastruktur eller eksterne driftstjenester.
