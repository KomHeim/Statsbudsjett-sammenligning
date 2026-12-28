# Fra bevilgning til tjeneste

[Utvikling i tjenestemål](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#resultat) · [Budsjettløp](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#budsjett) · [Kostnadsfordeling](OVERSIKT.md) · [Datakilder](METODE.md)

## Tjenestemål i 2024 og 2025

Velg først om driftskostnadene skal ha økt i faste kroner. Velg deretter terskel og resultatgruppe. Telleren for «minst ett svakere mål» gjelder bare virksomheter med minst ett sammenlignbart tjenestemål. Det første kortet viser også hvor mange av virksomhetene som faktisk kan vurderes. Eksporten følger filtrene og inneholder de underliggende målingene med kildelenker.

| Utvalg ved første publisering | Virksomheter |
|---|---:|
| Sammenlignbar drift | 181 |
| Sammenlignbar drift og minst ett relevant mål | 93 |
| Økt realdrift | 127 |
| Økt realdrift og minst ett relevant mål | 62 |
| Økt realdrift og minst ett svakere mål ved standard terskel | 33 |

Av de 33 har 17 bare ett relevant mål, 13 har både bedre og svakere mål, én har svakere og stabile mål og to har flere mål som alle er svakere. Antallet treff øker lettere når en virksomhet rapporterer mange mål. Antallet mål sier heller ikke hvor mange uavhengige tjenester som er undersøkt.

[Resultatberegningen](tools/review.py) bruker samme retning som den opprinnelige resultatvisningen. Høyere kvalitet er bedre. Kortere tid, færre feil, mindre kø og færre uønskede utfall er bedre. Aktivitet, bakgrunnstall, innsats og separate produktivitetsmål er fortsatt synlige i profilen, men inngår ikke i gruppene. Begge år må ha verdi og startverdien må være minst null.

- For mål i prosent sammenlignes differansen i prosentpoeng med 0,5 eller 1,0.
- For andre mål brukes 100 × (sluttverdi / startverdi − 1) med grense 2 eller 5 prosent. Ved null i utgangspunktet brukes bare retning.
- Grensen må overskrides. Stabil betyr innenfor valgt grense. Dette er en følsomhetskontroll med skjønnsmessige terskler, ingen signifikanstest. Tersklene endrer ikke hvilke virksomheter som har realvekst.
- Profilen bruker standardterskelen og viser også gruppen ved høyere terskel. Mangel på data gir ingen negativ karakter. Rangeringen av revisjonsobservasjoner er separat.

[Diskrimineringsnemnda](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#etat/988681954) har økt saksbehandlingstid og restanse samtidig som flere saker er avsluttet. [IMDi](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#etat/987879696) har to overlappende tidsmål. Ingen av disse eksemplene dokumenterer redusert effektivitet alene.

## Hvorfor endret kostnaden seg?

Profilen viser bidragene fra [regnskapsberegningen](OVERSIKT.md) og fremhever det største absolutte bidraget utenom KPI. Restkategorien omfatter flere typer utgifter. Hele virksomhetens drift kan dekke mange tjenester. En endring i antall saker eller tidsbruk er ikke automatisk forårsaket av endrede driftsutgifter.

Kildene til teksten kommer fra [dokumentregisteret](tools/evidence.py), [tildelingsbrevet](tools/delivery.py) og departementenes avsnitt som allerede er koblet til [måltallene](tools/results.py). Første kjøring bruker 59 PDF-er med entydig organisasjonskobling og 14 proposisjonsadresser. En felles revisjonsrapport med flere virksomheter er beholdt i dokumentsøket. Den inngår ikke i automatisk tildeling til én virksomhet.

| Merking | Hvordan lese den |
|---|---|
| Kildesammendrag | En kort gjengivelse av en kontrollert side eller et avsnitt. Krever at et bestemt tekstuttrykk fortsatt finnes der. Kilden kan omtale finansiering, oppdrag, én post eller et delresultat. |
| Automatisk teksttreff | Et forklarende uttrykk og et temauttrykk opptrer i samme setning. Les originalen for å fastslå om det gjelder årsvekst, et annet år, et delprosjekt eller avvik fra budsjett. |
| Ingen treff | Utvalget ga ingen tekst som oppfylte reglene. Andre dokumenter eller formuleringer kan gi flere forklaringer. |

Automatiske treff dekker lønn, årsverk, konsulentkjøp, andre driftskostnader og saksbehandling. [Reglene](tools/review.py) velger opptil tre PDF-sider per dokument med ulike temaer og eventuelt ett kort utdrag. I Prop. 1 S leses de tilknyttede avsnittene. En lenke til en omtale i et budsjettforslag dokumenterer en plan og må kontrolleres mot senere vedtak. Etatenes egne forklaringer er ikke uavhengig bekreftelse av årsakssammenhenger. Dokumenterte beløp kan overlappe flere regnskapsledd og legges derfor ikke til summen.

## Hvilket budsjett sammenlignes med regnskapet?

Budsjettløpet følger én kode innen ett år. Velg mellom utgifter og inntekter, alle poster eller samme avgrensning som forsiden. Kortene viser summen av tilgjengelige tall på hver side og hvert trinn. Søk og sortering påvirker tabellen og eksporten. Tabellen bruker millioner kroner med inntil tre desimaler. Detaljene og eksporten bruker kroner. Tall innen samme år er nominelle.

| Trinn | Dekning og kilde |
|---|---|
| Saldert | Stortingets opprinnelige vedtak 2010–2027. [Kilde per år](tools/sources.json) |
| Etter vårsesjonen | Stortingets [status 21. juni 2025](https://www.stortinget.no/globalassets/pdf/budsjettsiden/statsbudsjettet-2025/bevilgningstatsus-for-statsbudsjettet-2025-per-21.-juni-2025.pdf) og [status etter revidert nasjonalbudsjett 2026](https://www.stortinget.no/globalassets/pdf/budsjettsiden/statsbudsjettet-2026/bevilgningsstatus-etter-revidert-nasjonalbudsjett-2026.pdf). Endringen inkluderer også andre vedtak fram til publisering. |
| Nysaldert | Årets bevilgning i Meld. St. 3 for 2010–2025, før overførte beløp. Se [tabell 1.2](https://www.regjeringen.no/no/dokumenter/meld.-st.-3-20252026/id3157098/?ch=6) og [postene](https://www.regjeringen.no/no/dokumenter/meld.-st.-3-20252026/id3157098/?ch=7) for 2025. For 2026 brukes [Stortingets regneark](https://www.stortinget.no/globalassets/pdf/budsjettsiden/statsbudsjettet-2026/nysaldert-budsjett-2026.xlsx). |
| Regnskap | Meld. St. 3 for 2010–2025. Delårstall for 2026 er utelatt fra sammenligningen. |

Vårstatus 2010–2024 er ikke innlest. En strek betyr manglende beløp på dette trinnet. Nye eller utgåtte poster får ingen beregnet differanse der et ledd mangler. Differanser vises som senere beløp minus tidligere beløp. Når alle tre ledd finnes, er avvik mot saldert lik samlet budsjettendring pluss avvik mot nysaldert. Ta hensyn til overføringer, merinntekter og særskilte fullmakter før en vurdering av budsjettoverskridelse. Samme nummer kan skifte formål over tid.

[Eksempel med NAV post 605.01 i 2025](https://komheim.github.io/Statsbudsjett-sammenligning/oversikt/#budsjett/2025/ut/60501) har regnskap 132,909 mill. kr over saldert og 197,636 mill. kr under nysaldert. Posten er én del av virksomhetens drift.

## Drift og kontroller

Kjør `python tools/review.py` og `python tools/stages.py` med prosjektets Python-avhengigheter, curl og pdftotext. [GitHub Actions](.github/workflows/audit.yml) bygger etter kildeoppdatering, tester før publisering og lagrer resultatene i Git og GitHub Releases. Nettleseren laster kun det valgte budsjettåret fra `oversikt/budsjett/`. Ingen kildeforespørsler fra nettsiden er nødvendig.

- [Budsjettleseren](tools/budget.py) avstemmer kapitler og hver side mot separate PDF-totaler. Vårstatus kan ha ulike inntekts- og utgiftssummer.
- [Årsfilene](tools/stages.py) bygges fra versjonerte grunndata og tre vedtakskilder med SHA-256. På kapittel 2445, 2460, 2470 og 5440 i regnearket er underlinjene til post 24 kontrollert mot driftsresultatet og utelatt fra summeringen.
- [Datatestene](tests/test_review.py) avstemmer alle år, sjekker endepunktene og prøver manglende data, terskler og kildelenker. [Nettlesertesten](tests/monitor_browser.py) prøver filtre, mobilvisning, kildevisning, postvalg og navigering fra den opprinnelige siden.
- Nye år og nye dokumenttyper krever utvidelse av kilderegisteret. Kildesammendrag må vurderes på nytt når en kilde endres. Tidligere utgaver finnes under [utgivelser](https://github.com/KomHeim/Statsbudsjett-sammenligning/releases).
