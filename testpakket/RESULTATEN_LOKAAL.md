# Lokale resultaten (developer-tested; NIET onafhankelijk getest)

Omgeving: Linux, Node v22.23.5, Google Chrome (/usr/bin/google-chrome) via CDP, headless, sequentieel. Geheugen niet gemeten (`/usr/bin/time` ontbreekt; `max_rss_kb` = null in de JSON).
Basis: branch `nacht/douglas-integratie` (origin/main 34d01c8 + 8 nacht-branches). Alle runs via `node testpakket/run.mjs --profile <p>` ECHT gedraaid.

| Profiel | Exitcode | Duur | Tests |
|---|---|---|---|
| smoke | 0 | 7 s | ref-zaaglijst 9/9, opslag-compat 6/6, browser-smoke 1/1 |
| regression | 0 | 187 s | + bestaande-unit 209/209, browser-routes 21/21 |
| full | 0 | 331 s | + browser-layout-negatief 8/8, bestaande-e2e 107/107 |

Per test (full): ref-zaaglijst 0 s, opslag-compat 0 s, browser-smoke 6 s, bestaande-unit 47 s, browser-routes 130 s, browser-layout-negatief 45 s, bestaande-e2e 103 s.
Gemeten prestaties (Chromium headless, software-GL): import + eerste render van 100 balken ca. 130-180 ms; vier aanzichten + zaaglijst bij 100 balken ca. 0,5 s.

Nieuw geschreven tests: 9 + 6 + 1 + 21 + 8 = **45** (+ 2 wrappers die de bestaande 209 tests en 107 e2e-controles aanroepen).
Mutatiecontrole referentietest: zaagsnede uit `boardPlan` weggehaald -> 2 tests rood; `ceil1` -> `floor` -> 2 tests rood; originele code -> 9/9 groen.

## NIET UITGEVOERD
* WebKit/Safari en echte iPhone/Android-tablet (alleen Chromium-emulatie 390x844, 1280x800, 1440x900).
* Geheugenmeting (geen `/usr/bin/time`).
* Offline/PWA: gedekt door de bestaande `tests/pwa-upgrade-browser.test.js` (zit in bestaande-unit), niet opnieuw geschreven.

Screenshots: `testpakket/uitvoer/screenshots/` (22 stuks). Machineleesbaar: `testpakket/uitvoer/result-<profiel>.json`, `junit-<profiel>.xml`.
