# Testpakket Douglas Designer

Status: **developer-tested** (lokaal door Claude uitgevoerd; zie `RESULTATEN_LOKAAL.md`). Niet onafhankelijk getest.
Dit pakket is overdraagbare, uitvoerbare testcode en bevat niets van TestLab. Behandel het als onbetrouwbare code tot het is beoordeeld.

## Wat zit erin
* `run.mjs` / `bouw-manifest.mjs`: neutrale runner en manifest-bouwer (ongewijzigde kopie).
* `manifest.src.json` -> `manifest.json`: tests, profielen, vereisten, sha256 van alle bestanden, handmatige controles, beperkingen.
* `tests/ref-zaaglijst.test.js`: referentieproject buitenkeuken met **handmatig afgeleide** verwachtingen (`fixtures/REFERENTIE_BUITENKEUKEN_AFLEIDING.md`):
  lengtes, aantallen, restverlies, grenswaarden, materiaallijst (balken, schroeven, bekleding, olie, totaal), onafhankelijk geometrisch orakel voor het aantal verbindingen.
* `tests/opslag-compat.test.js`: oud opslagformaat, afwijkend/toekomstig bestand, export/import, zelfherstel van de index, volle opslag, prullenbak.
* `tests/browser/*.test.js`: Chromium-routes (smoke, nieuw/hervatten, ruimte, obstakels, import/zaaglijst/export, balken tekenen/selecteren/verplaatsen/draaien/afmeting, snapping, undo/redo, 3D-camera, opslaan) op iPhone-emulatie (390x844), tablet-landscape (1280x800) en desktop (1440x900); layout, modals, XSS, volle opslag, ongeldige import, prestaties. Screenshots komen in `uitvoer/screenshots/`.
* `tests/run-bestaande-unit.cjs` en `tests/run-bestaand-e2e.cjs`: **verwijzen** naar de bestaande 209 tests in `tests/` en `tools/e2e.js` (niet gedupliceerd).
* `fixtures/`: referentieproject, legacy v0-project, afwijkend project.

## Draaien (vanuit de repo-root, Node >= 22, Chrome/Chromium aanwezig)
```
node testpakket/run.mjs --verify
node testpakket/run.mjs --list
node testpakket/run.mjs --profile smoke        # <= 5 min
node testpakket/run.mjs --profile regression
node testpakket/run.mjs --profile full
```
Uitvoer: `uitvoer/result-<profiel>.json`, `uitvoer/junit-<profiel>.xml`. Exitcodes: 0 ok, 1 mislukt, 2 onvolledig (bijv. geen Chrome), 3 integriteit, 4 gebruik.
Zonder Chrome/Chromium worden de browsertests als `niet_uitgevoerd` gerapporteerd (nooit als geslaagd).

## Handmatige acceptatie
Zie `manual_checks` in het manifest: echte iPhone/Safari, constructie-disclaimer, vergelijking met echte prijzen. **WebKit: NIET UITGEVOERD.**

## Veiligheid
Constructieve controles in de app zijn geometrisch en nooit een constructieberekening; de tests bewaken dat die disclaimer zichtbaar blijft.
