# AGENTS.md — gezamenlijke werkwijze Douglas Designer

Deze regels gelden voor iedere ontwikkelagent (Claude Code, Codex, ChatGPT) en voor menselijke bijdragers aan `eelbrethouwer-jpg/Douglas-designer`. Agent-specifieke aanvullingen mogen deze regels niet afzwakken.

## 1. Bron van waarheid
- GitHub is de bron van waarheid. Controleer bij de start van een taak de actuele remote `main`-HEAD en open PR's, en noem de gecontroleerde SHA in je verslag.
- Wat niet op GitHub staat (chatgeschiedenis, lokale bestanden) geldt niet als vastgestelde projectstatus.

## 2. Verplichte controles per PR
```sh
node --test tests/*.test.js
python3 -m http.server 8765 & node tools/e2e.js   # browsertest, Chrome nodig
```
- Een test die niet is uitgevoerd, rapporteer je als **niet uitgevoerd**, nooit als geslaagd.
- Documentatie-only PR's: `git diff --check` en de bevestiging dat alleen documentatie is gewijzigd.

## 3. Statusbegrippen
Onderscheid altijd: **Gebouwd** · **Automatisch getest** (lokaal of CI, met commit en commando) · **Praktisch getest** (op een echt apparaat) · **Gepubliceerd/uitgerold**.

## 4. Samenwerkingskern (gedeeld over repo's)
<!-- BEGIN GEDEELDE KERN: in alle repo's identiek houden. Repo-specifieke regels staan elders in dit bestand en in het blok hieronder. -->
**Rollen.** GitHub is het enige gedeelde loket; agents synchroniseren niet onderling, alles loopt via issues, PR's, PR-commentaar en bestanden in de repo.
1. **Eigenaar** beslist over scope, merges, tags, releases en alles wat niet terug te draaien is. Een GO van een reviewer is geen akkoord van de eigenaar.
2. **Bouwer (Claude Code):** één taak = één branch = één draft-PR; branches beginnen met `claude/`. Stopt na elke PR en wacht op "ga door".
3. **Onafhankelijke reviewer (Codex of ChatGPT):** reviewt op de exacte HEAD-SHA van de PR, volgens [`docs/REVIEW_TEMPLATE.md`](docs/REVIEW_TEMPLATE.md), als commentaar in de PR.
4. **Testlaag (optioneel: Playwright; ego lite alleen na akkoord, zie [`HomeHub/docs/EGO_LITE_ONDERZOEK.md`](https://github.com/eelbrethouwer-jpg/HomeHub/blob/main/docs/EGO_LITE_ONDERZOEK.md)):** voert tests uit op basis van een testtaak-issue en levert een rapport.

**Branch- en PR-regels.** Werk vanuit actuele `main` (`git ls-remote origin refs/heads/main` vergelijken met de checkout; afwijking melden). Geen directe pushes op `main`. Push niet op andermans branch. Merge/tag/release alleen met expliciet eigenaarsakkoord voor die actie. Een nieuwe push na een review vraagt een nieuwe review.

**Reviewschaal.** Per bevinding: BLOCKER / HOOG / MIDDEL / LAAG, met bestand/regel, bewijs, risico en kleinste veilige correctie. Eindoordeel: GO / GO MET OPMERKINGEN / NO-GO, uitgesplitst naar eigen tests, geverifieerde CI en open (fysieke) testen.

**Handoff-eisen.** Elke PR eindigt met de handoff uit het PR-sjabloon: branch, HEAD-SHA, gewijzigde bestanden, controles met resultaat, wat NIET getest is en waarom, blokkades, voorgestelde volgende stap. Niet uitgevoerd = "niet uitgevoerd", nooit "geslaagd". Feiten (met bron), schattingen en meningen worden gelabeld.

**Taakkaart.** Een taak start als issue met het sjabloon "Taakkaart" (`.github/ISSUE_TEMPLATE/taakkaart.md`); testtaken met "Testtaak".
<!-- EIND GEDEELDE KERN -->

### Repo-specifiek (Douglas Designer)
- De kwaliteitspoorten in [`QUALITY_GATES.md`](QUALITY_GATES.md) blijven gelden; deze kern vervangt ze niet.
- Bestaande projecten, back-ups en opslag van gebruikers blijven leesbaar; een wijziging van het opslagformaat vraagt een migratiepad en eigenaarsakkoord.
