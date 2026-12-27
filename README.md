# Statsbudsjettet 2010–2027

[**Åpne den interaktive analysen på GitHub Pages**](https://komheim.github.io/Statsbudsjett-sammenligning/)

[Last ned prosjektet som ZIP](https://github.com/KomHeim/Statsbudsjett-sammenligning/archive/refs/heads/main.zip), pakk det ut og åpne **index.html** i en oppdatert nettleser. Behold mappen `data` ved siden av nettsiden. Appen leser data lokalt uten server eller eksterne skript. Bare kildelenkene krever internett.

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
