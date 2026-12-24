# Seekarte: Designsystem für `/hamburg`

Vorbild ist die deutsche Seekarte. Lebende Übersicht: `/hamburg/design`.

## Regeln
- **Farben** stehen nur in `src/lib/hamburg-design.ts`. CSS-Variablen, Kartenstil und Kartenzeichen werden daraus erzeugt.
- **Magenta** nur für Auswahl, Fokus und Links. **Lattengelb** nur für den Pegel.
- **Zeichen:** eine Form je Kategorie. Farbe ist nie das einzige Merkmal.
- **Schrift:** Besley 800 für Namen, Besley kursiv nur für Zahlen, Barlow für alles andere. Auf der Karte stehen Landnamen gerade und Gewässernamen kursiv.
- **Flächen:** flach, Tuschelinie, Radius 2 px. Keine Schatten, kein Glas, keine Verläufe. Rund sind nur Kartenwerkzeuge.
- **Bewegung** nur als Antwort auf eine Auswahl. `prefers-reduced-motion` schaltet sie ab.
- **Tabu:** Tarnmuster, Schablonenschrift, Fadenkreuze. Die Karte zeigt Geschichte, keine Ziele.

Text hat mindestens 4,5:1 Kontrast, Zeichen mindestens 3:1 auf jeder Kartenfläche. `npm test` prüft beides.
