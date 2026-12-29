# Offentlig ressursbruk · metode og etterprøving

[Oversikt](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/) · [Ukesrapporter](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#rapport) · [Kildeoversikt](METODE.md) · [Gjenværende arbeid](STATUS.md)

## Hvilke tall vises?

Nasjonal oversikt summerer utgiftspostene i Meld. St. 3 etter samme avgrensning som [budsjettsiden](https://komheim.github.io/Statsbudsjett-sammenligning/#budsjett). Kapitlene 2440, 2442 og 2800 og postene 90–99 er utelatt. Realvekst er regnskap i 2025 delt på regnskap i 2024 oppjustert med KPI, minus én. Dette er statens utgifter etter valgt avgrensning. Kommuneregnskap og kontraktsverdier legges aldri oppå totalen.

Rektanglene viser de 12 største kapitlene målt etter summen av positive salderte utgiftsposter i 2025, i milliarder kroner. Velg et kapittel for å åpne den største posten. [Finansdepartementets kilder](tools/sources.json) og [SSBs KPI](https://www.ssb.no/priser-og-prisindekser/konsumpriser/statistikk/konsumprisindeksen) er grunnlaget. De enkelte datakildene har ulike sluttdatoer. Rapportdato er tidspunktet for analysen.

De 225 virksomhetsprofilene omfatter også historiske virksomheter. 187 har driftstall i 2025 i første uttrekk. Bare når samme regnskapsprinsipp finnes i begge år, vises realvekst. Varmekartet viser årlig prosentvis realendring med fargeintensitet avgrenset ved omtrent 15 prosent. Lenken går til virksomhetens serie. Organisasjonsnummer alene sikrer ikke uendret oppgaveportefølje. Etatenes ulike mandat begrenser sammenlignbarheten.

## Fra kroner til årsverk

Grunnlaget er [DFØs driftsregnskap](https://statsregnskapet.dfo.no/last-ned), [bemanningsserien](tools/workforce.py) og [reglene for avstemming](METODE.md). 141 virksomheter i første uttrekk har komplett kontantdrift med ikke-negative månedssummer, årsverk, lønn og konsulenttall begge år. Lønn omfatter artskontoene 500–503, 505–506, 510–513 og 515–516 på identifiserte driftsposter for virksomheten. Lønnstabellen under viser også andre poster. Konsulenter dekker 670–673. Innleie på 674 inngår i resten. Årsverk er for virksomheten som helhet.

La 0 og 1 være 2024 og 2025. D er drift, L lønn, N årsverk, K konsulenter og p er 100 / 97,1. Alle beløp før justering er i løpende kroner.

| Bidrag | Beregning |
|---|---|
| Generell prisvekst | D₀ × (p − 1) |
| Volum av årsverk | p × L₀ × (N₁ / N₀ − 1) |
| Endret lønn per årsverk | L₁ − p × L₀ × N₁ / N₀ |
| Konsulentkjøp ut over prisveksten | K₁ − p × K₀ |
| Øvrig realendring | D₁ − D₀ minus de fire første bidragene |

Beregningen holder først gjennomsnittslønn konstant og legger samspillet mellom sats og volum i satsleddet. Overtid, endret personalsammensetning og arbeidsoppgaver kan endre satsen. Den kan ikke tolkes som lønnsoppgjøret. Resten kan blant annet omfatte pensjon, lokaler, kjøp, omorganisering og nye oppgaver. Undersøk tildelingsbrev og årsrapport før du trekker slutninger.

Oversikten over svakere tjenestemål krever positiv realvekst og minst ett svakere mål for tid, kvalitet, feil, kø eller uønsket utfall. Grensen er over 0,5 prosentpoeng for prosentmål og over 2 prosent relativ endring for øvrige mål. Ved null i utgangspunktet brukes retning. Aktivitet alene teller ikke. Visningen er selektiv, og alle tilgjengelige målinger står på profilen med kildelenker.

## Hva sier poengene?

De [åtte kontrollene](METODE.md) avgjør hvilke observasjoner som tas med. Poengene er egne prioriteringsregler for videre kontroll. De vurderer verken skyld, sannsynlighet for lovbrudd eller samlet kvalitet i en virksomhet.

| Felt | Skala 0–100 |
|---|---|
| Vesentlighet | 20 × log10(absolutt beløp / 100 000), avgrenset til 0–100. Én million gir 20 og ti milliarder gir 100. Beløpet kan være et avvik eller hele den berørte driften. Sammenlign helst samme kontrolltype. |
| Statistisk styrke | 10 × absolutt robust z-verdi, maksimalt 100. Bare desembertesten har dette målet. Det beskriver utslagets størrelse, ikke teststyrke i betydningen sannsynlighet for å oppdage en effekt. |
| Datadekning | Andel tilgjengelige år av seks budsjettår, andel av seks kommunefelt eller andel av tre virksomhetsår med komplett kontantserie for perioden eller rapportert SRS-drift. Kommunefeltene er kostnad, døgn, eldreandel, korttidsandel, legetimer og legetilsyn. Måler tilgjengelighet, ikke kildens korrekthet eller fullstendigheten av resultater. |
| Prioritet | Vektet gjennomsnitt med 60 prosent vesentlighet, 25 prosent dekning og 15 prosent statistisk utslag. Uten z-verdi deles de to første vektede bidragene på 0,85. Avrundes til hele poeng. |

Ved lik prioritet sorteres det på beløp og deretter stabil ID. Nasjonal oversikt viser nyere observasjoner. Rapporten inkluderer også eldre budsjettløft. Beløp kan overlappe og skal aldri summeres som potensielle innsparinger.

## 42 hypoteser om kommunale tjenester

[Byggeskriptet](tools/monitor.py) kobler 14 mål til tre ressursmål i fem områder. Ressursmålene er realendring i brutto drift og lønn per innbygger og endring i lønnsandel i prosentpoeng. Hvert tjenestemål måles i endring i opprinnelig enhet. Kommuner må ha samme kode i årsparet og gyldig grunnlag for hver variabel. Kildekoder og tabeller følger hvert resultat.

- [KOSTRA 12367](https://www.ssb.no/statbank/table/12367/) og [12362](https://www.ssb.no/statbank/table/12362/) gir kostnader for funksjon 253, 241, 232, barnehage og grunnskole.
- [Tjenestemålene](tools/services.py) kommer fra 12209, 12293, 12005, 11993, 13502 og 12255. Ressursområdet kan være bredere enn tjenestemålet. Totalt driftsgrunnlag gjelder bare kommunene i valideringsutvalget for dette paret.
- [Testen](tools/audit_stats.py) krever minst 60 kommuner og variasjon. Rangene sentreres innen grupper av kommuner med under 5 000, 5 000–19 999, 20 000–49 999 og minst 50 000 innbyggere. 5 000 permutasjoner gir tosidig p-verdi. 1 000 parvise bootstraputvalg med faste rangtransformasjoner gir et omtrentlig 95 prosent intervall. Følsomhet viser korrelasjonen uten kommuner under 5 000 når minst 40 gjenstår.
- Benjamini–Yekutieli justerer hver runde over alle 42 par, inkludert ikke testbare par med p satt til 1 kun i korreksjonen. Et par må ha q ≤ 0,05 i både 2022–2023 og 2024–2025 og samme fortegn. Tidsperiodene er adskilt, men kan ha de samme kommunene. Dette er utforskende gjentakelse i historiske data. Behov, demografi og endret rapportering kan forklare sammenhenger. Fravær av utslag utelukker heller ikke en effekt.

Kommunekartet følger [modellen for institusjonsomsorg](ANALYSE.md). Fargene skiller fem grupper etter observerte kvantiler. Grått betyr manglende data. Kostnadsavstand er modellert og krever egne undersøkelser. Punktdiagrammet viser langtidsbeboere vurdert av lege og utgift per oppholdsdøgn. [Kartverket via robhop](https://github.com/robhop/fylker-og-kommuner) er kartkilde under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). For å bygge det forenklede kartet på nytt, legg [Kommuner-S.geojson](https://raw.githubusercontent.com/robhop/fylker-og-kommuner/main/Kommuner-S.geojson) i `.cache/geo` og kjør `python tools/map.py` med Shapely og pyproj. Skriptet verifiserer SHA-256, projiserer til EPSG 25833 og forenkler kyst og grenser. Kartet er til oversikt.

Innkjøpsvisningen bruker [TED-utvalget og konsentrasjonsberegningen](SPOR.md) for 2025, minst fem tildelinger og ingen rammeavtaler. HHI er summen av kvadrerte verdiandeler multiplisert med 10 000. Stolpene viser hver leverandørs andel av utvalget. Andre kjøp kan endre bildet.

## Publisering, rapporter og kontroll

[Arbeidsflyten](.github/workflows/audit.yml) kjører normalt onsdager kl. 05.24 UTC og kan startes manuelt. Den oppdaterer DFØ, innkjøps- og dokumentutvalg og nordiske data etter eksisterende regler. KOSTRA, årsrapporter, budsjett og bemanning er versjonerte paneler som krever egne kildeoppdateringer. Ny rapportdato innebærer ikke nye tall i alle panelene. Nettleseren bruker bare statiske filer fra GitHub.

- Kjør `python tools/monitor.py` etter `python tools/lab.py` med de versjonerte datafilene. Rapporten får gjeldende ISO-uke i UTC. Uendret omkjøring samme uke gir ingen ekstra rapport. Ny versjon samme uke får et løpenummer.
- [Rapportindeksen](https://komheim.github.io/Statsbudsjett-sammenligning/rapporter/index.json) peker på uker med Markdown og JSON. `oversikt/feed.xml` gir RSS. Detaljfilen inneholder alle testpar, observasjoner og endringer. Git-historikken og [utgivelsene](https://github.com/KomHeim/Statsbudsjett-sammenligning/releases) gir tidligere kildeuttrekk.
- `oversikt/grunnlag.json.gz` sammenlignes med forrige lagrede versjon. Post har saldert budsjett og regnskap. Drift har nominell årssum. Månedsføring har januar til siste tilgjengelige måned. Indikator har enhet, type og årstall med verdier. Mål har plan, resultat, enhet og dato. Observasjon har navn, referanse, faktisk verdi og beløpsgrunnlag.
- En ny nøkkel gir «ny», endret verdi gir «endret» og bortfall gir «utgått». Navneendring i et mål kan gi to hendelser. Forskjeller kan skyldes endret uttrekk. Utgått er ingen bekreftelse på at et problem er løst. Første måling etablerer sammenligningsgrunnlaget.
- Kjør `python tests/test_monitor.py` og `CHROME=/sti/til/chrome python tests/monitor_browser.py`. Testene omfatter avstemming, manglende data, beregninger, arkiv, RSS, kart, nedlasting og navigering fra forside til regnskap.
