# Tjenester over tid

[Åpne historikken](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#historikk/kpr/1506/Tj_15/2020/2025). Velg kilde, enhet, måltall og år. «Vis alle år» viser også hull i tidsserien. Adressen deler utvalget. CSV og JSON gjelder den valgte serien.

## Første uttrekk 28. desember 2026

| Kilde | Dekning | Tolkning |
|---|---|---|
| FHI KPR 634 | 2017–2025, 23 måltall inkludert totalen | Unike brukere per tjeneste per år. Kan overlappe. Utsira rapporterer sammen med Karmøy. |
| SSB PxWeb v2 | 2015–2025, 56 mål i 16 områder | Kommunenummer per regnskapsår. Variabelkoder i tools/services.py og kostnadsgrupper og brudd i services.js. |
| FHI NPR 517, 464, 518 og 520 | 2017–2025, 38 kombinasjoner av måltall, tjeneste og aktørgruppe | Somatikk, psykisk helsevern for barn, unge og voksne og rusbehandling. Kun helår, etter bosted. Landet og fire regioner. Ikke summer aktørgruppene. |
| HK-dir DBH 750 | 2011–2025, 21 læresteder | Parameter 1 og 2 for gjennomføring, 4 for studiekvalitet og tellerne i 6 og 14 for publisering og studiepoeng. Krever positiv nevner. |
| Statsforvalteren 257 | 2019–2025, ti embeter | Maskinlesbare tabeller i årsvis HTML. Behandlede byggesaksklager og andel ferdige innen 12 uker. |
| Stortinget | 2010–2025, 17 grupper | Skriftlige spørsmål i 17 sesjoner fra 2009–2010. Kalenderdager i norsk tid fra sendt til besvart, gruppert etter svarår. Minst ti gyldige svar. |

Koblinger til læresteder, embeter og statsrådsporteføljer finnes i tools/results.py. Svar på vegne av en statsråd tilordnes dennes portefølje. Historiske alias er skjønnsmessige og ukjente koder utelates. Flyttede oppgaver, nye fagtilbud og organisasjonsendringer kan gi utslag. Tjenestemål for 2024–2025 er en separat vurdering og endres ikke av historikken.

## Beregning og begrensninger

Kommuner følger gyldige serier i kommuneregnskapet, med 357 valg. Tidligere kommuner summeres ikke over sammenslåinger. Bare numeriske FHI-celler beholdes. Strek kan skyldes skjerming, manglende rapportering, kommunegrenser eller manglende måltall. Reelle nuller bevares. Ikke alle kombinasjoner har data.

Kommunale brutto driftsutgifter beregnes som tusen kroner × 1 000 × KPI 2025 / KPI for året. For hjemmetjenester brukes funksjon 254 eller summen av 257 og 258 når begge finnes. KPR vises med hele FGK9. Statlige serier viser fullstendige driftstall fra virksomhetsoversikten i faste 2025-kroner. Ved ulik regnskapsbasis utelates realvekst. Bosted i NPR kobles ikke til helseforetakenes regnskap.

Endring er 100 × (slutt/start − 1) ved positiv start, eller differanse i prosentpoeng for prosentandeler. Begge endepunkter må finnes. Kjente markerte definisjonsbrudd i KOSTRA sperrer beregningen. Hver søylegruppe starter på null og skaleres etter største verdi i utvalget. Kostnadsområdet dekker flere oppgaver. Samvariasjon dokumenterer verken årsak, ressursbruk per behandling eller endret kvalitet.

## Oppdatering

Kjør fra prosjektroten med Python 3.12, curl og Node 22.

```sh
python tools/history.py --refresh
python tests/test_history.py
CHROME="$(command -v google-chrome)" python tests/monitor_browser.py
```

Ukentlig GitHub Actions og manuell kjøring oppdaterer historikken. Eldre stortingssesjoner mellomlagres i opptil 90 dager. Fjern .cache/history før kjøring for helt nytt uttrekk. [Kildelogg](oversikt/historikk/sources.json) viser kontrolltidspunkt, adresser, POST-utvalg og SHA-256 av svarene. Svar kan endre seg ved revisjoner. Versjonerte, komprimerte utdrag ligger i oversikt/historikk og GitHub Releases. Ved feil stopper publisering. Tester kontrollerer referansetall og krever vurdering ved revisjon.

[Helsedirektoratets NKI](https://utvikler.helsedirektoratet.no/) er ikke aktivert. [Tilgang](https://www.helsedirektoratet.no/om-oss/apne-data-api/fa-tilgang-til-helsedirektoratets-api-tjeneste-hapi) krever abonnement. Fremtidig import skal hente vedlegg med abonnementsnøkkel i GitHub Actions, validere perioder, enheter og skjerming og levere rows[enhet][år][indikator], fields og names til add i tools/history.py. Nøkler skal aldri ligge i Pages eller kildeloggen.
