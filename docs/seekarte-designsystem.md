# Seekarte: Designsystem für `/hamburg`

Vorbild ist die deutsche Seekarte. Lebende Übersicht: `/hamburg/design`.

## Regeln
- **Farben** stehen nur in `src/lib/hamburg-design.ts`. CSS-Variablen, Kartenstil und Kartenzeichen werden daraus erzeugt.
- **Alte Karte:** „Historische Orte“ nutzt eigene Paletten (`light-alt`, `dark-alt`) und die Kurslinien einer Windrose. Alles andere bleibt gleich.
- **Magenta** nur für Auswahl, Fokus, Links und die Linie der offenen Tour. **Lattengelb** nur für den Pegel.
- **Zeichen:** eine Form je Kategorie. Farbe ist nie das einzige Merkmal.
- **Ansichten:** Orte ohne Foto zeigen eine Tuschezeichnung je Kategorie, immer mit dem Hinweis „Beispielbild“. Keine Waffen, keine echten Anlagen.
- **Schrift:** Besley 800 für Namen, Besley kursiv nur für Zahlen, Barlow für alles andere. Auf der Karte stehen Landnamen gerade und Gewässernamen kursiv.
- **Flächen:** flach, Tuschelinie, Radius 2 px. Keine Schatten, kein Glas, keine Verläufe. Rund sind nur Kartenwerkzeuge.
- **Bewegung** nur als Antwort auf eine Auswahl. `prefers-reduced-motion` schaltet sie ab.
- **Tabu:** Tarnmuster, Schablonenschrift, Fadenkreuze. Die Karte zeigt Geschichte, keine Ziele.

Text hat mindestens 4,5:1 Kontrast, Zeichen mindestens 3:1 auf jeder Kartenfläche. `npm test` prüft beides.
