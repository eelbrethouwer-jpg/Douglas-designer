# Referentieproject buitenkeuken-onderstel — handmatige afleiding

Bestand: `referentie-buitenkeuken.project.json`. De verwachte uitkomsten hieronder zijn **met de hand afgeleid uit de
geometrie en de bedrijfsregels van de app (zie "Gebruikte regels")**, niet uit de uitvoer van `boardPlan()` of
`materials.build()`. De test `testpakket/tests/ref-zaaglijst.test.js` bevat dezelfde getallen als vaste verwachtingen.

> Dit is een geometrische/inkoopkundige referentie. Het is **geen constructieberekening** en zegt niets over draagkracht,
> verbindingen of veiligheid.

## Ontwerp (mm)
Onderstel 1800 breed (x) × 700 diep (z) × 900 hoog (y), alles Douglas 50 × 100 mm. Een balk met as `x` heeft
doorsnede 100 hoog × 50 diep, as `y` 50 breed × 100 diep, as `z` 50 breed × 100 hoog. Coordinaat = linksonder-voor-hoek.

| Groep | Aantal | As | Lengte | Positie (x, y, z) |
|---|---|---|---|---|
| Poot | 4 | y | 900 | (0,0,0) (1750,0,0) (0,0,600) (1750,0,600) |
| Regel boven (voor/achter) | 2 | x | 1700 | (50,800,0) (50,800,650) |
| Regel onder (voor/achter) | 2 | x | 1700 | (50,200,0) (50,200,650) |
| Zijregel boven (links/rechts) | 2 | z | 500 | (0,800,100) (1750,800,100) |
| Zijregel onder (links/rechts) | 2 | z | 500 | (0,200,100) (1750,200,100) |

Controle van de maten: poten staan 50 breed op x = 0..50 en 1750..1800, 100 diep op z = 0..100 en 600..700. De x-regels
lopen dus tussen de poten van x = 50 tot 1750 = **1700**; de z-regels tussen de poten van z = 100 tot 600 = **500**.
Totale breedte = 50 + 1700 + 50 = 1800, totale diepte = 100 + 500 + 100 = 700. Hoogte poot = 900.

Totaal aantal balken **12**; totale zaaglengte = 4 × 900 + 4 × 1700 + 4 × 500 = 3600 + 6800 + 2000 = **12 400 mm**.

## Instellingen in het bestand
Handelslengte 2800 mm, zaagsnede 3 mm, balkprijs € 16,95, 2 schroeven per verbinding, doos à 200, reserve 10 %,
olie 10 m²/L met 2 lagen. Prijzen (eigen invoer): schroeven € 12,50 per doos, bekleding € 18,00 per m², olie € 25,00 per L.
Eén bekledingspaneel 1800 × 500 mm (dikte 20), geen werkblad (geen modules).

## Zaaglijst
**Gebruikte regel:** per profiel worden de stukken van lang naar kort in de eerste handelsbalk gelegd waar ze nog passen;
een tweede stuk op dezelfde balk kost één zaagsnede (3 mm) extra. Een stuk langer dan de handelslengte past nergens.

1. Ondergrens: 12 400 mm / 2800 mm = 4,43 → minstens **5** handelsbalken nodig, ook zonder zaagsneden.
2. Twee stukken van 1700 samen: 1700 + 3 + 1700 = 3403 > 2800, dus elke 1700 krijgt een eigen balk (balken 1-4).
3. Op elke balk 1-4 past een 900: 1700 + 3 + 900 = 2603 ≤ 2800. Een 500 erbij: 2603 + 3 + 500 = 3106 > 2800, past niet.
4. De vier stukken van 500 komen op balk 5: 500, 500+3+500 = 1003, 1506, 2009 (≤ 2800).

Resultaat: **5 balken**: vier balken met [1700, 900] (gebruikt 2603, rest 197) en één balk met 4 × 500 (gebruikt 2009, rest 791).
Gebruikt totaal = 4 × 2603 + 2009 = 12 421 (= 12 400 zaaglengte + 21 mm zaagsneden: 4 × 3 + 3 × 3).
**Restverlies** = 5 × 2800 − 12 421 = 14 000 − 12 421 = **1579 mm** (4 × 197 + 791 = 788 + 791 = 1579 ✓).
Balkenkosten = 5 × € 16,95 = **€ 84,75**.

### Grenswaarden (zelfde afleiding)
* Zaagsnede 0: gebruikt = 12 400, rest = 14 000 − 12 400 = 1600; indeling blijft 4 × [1700, 900] + [4 × 500] (1700+900+500 = 3100 > 2800).
* Zaagsnede 10: balk 1-4 = 1700 + 10 + 900 = 2610; balk 5 = 2000 + 3 × 10 = 2030; rest = 14 000 − (4 × 2610 + 2030) = 1530.
* Handelslengte 1699: de vier stukken van 1700 passen nergens → 4 onmogelijke stukken, langste 1700; 900 en 500 worden wel gepland.
* Handelslengte 3403: 1700 + 3 + 1700 = 3403 past precies (twee balken). De vier 900 : drie samen (2706) op balk C, de vierde op D;
  de 500-en: eerste op C (2706 + 3 + 500 = 3209 ≤ 3403), de overige drie op D (900 + 3 × 503 = 2409).
  Vier balken, gebruikt 3403 + 3403 + 3209 + 2409 = 12 424 (= 12 400 + 24 zaagsneden-mm), rest = 4 × 3403 − 12 424 = 13 612 − 12 424 = **1188**.

## Verbindingen
Een verbinding = twee niet-evenwijdige balken waarvan de kopse kant de ander raakt (tolerantie 1 mm, dwarsoverlap > 5 mm).
* Elke bovenregel (as x) eindigt bij x = 50 en x = 1750 tegen een poot (poot y 0..900 overlapt regel y 800..900 over 100 mm; z-overlap 50 mm): 2 regels × 2 uiteinden = 4.
* Elke onderregel idem (poot overlapt y 200..300 over 100 mm): 4.
* Elke zijregel boven (as z, 500 lang) raakt met z = 100 en z = 600 de voor- en achterpoot (x-overlap 50, y-overlap 100): 2 regels × 2 = 4.
* Zijregels onder: 4.
* Regels onderling raken niet: de z-regels (z 100..600) liggen niet binnen 1 mm van de x-regels (z 0..50 en 650..700).
Totaal **16 verbindingen**.

## Materiaallijst
* Douglas balken 50 × 100 × 2800: **5 st**, 12 zaagstukken, € 84,75.
* Schroeven: 16 × 2 = 32, + 10 % = 35,2 → naar boven **36 stuks** → 36 / 200 → **1 doos**, € 12,50.
* Bekleding: 1800 × 500 mm = 0,9 m²; + 10 % = 0,99 → naar boven op 0,1 = **1,0 m²**, € 18,00.
* Afwerking (olie): oppervlak = omtrek 2 × (50 + 100) = 300 mm × 12 400 mm = 3 720 000 mm² = 3,72 m²;
  × 2 lagen / 10 m² per liter = 0,744 L → naar boven op 0,1 = **0,8 L**, € 20,00.
* Geen werkblad, fronten, beslag of apparatuur (geen modules).
* Totaal met ingevulde prijzen = 84,75 + 12,50 + 18,00 + 20,00 = **€ 135,25**.

## Gebruikte regels (uit de documentatie/spec, niet uit de rekenuitkomst)
Eerste-passende-balk-van-lang-naar-kort met zaagsnede tussen stukken; 0,1-afronding naar boven bij m² en liters; reserve = 1 + % / 100;
schroeven = verbindingen × schroeven per verbinding × reserve, omhoog afgerond, per doos omhoog afgerond. Olie-oppervlak gaat uit van
een omtrek van 300 mm (50 × 100); bij andere profielen is dat een benadering (bekende beperking, niet getest als "juist").
