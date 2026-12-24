# Militärorte Hamburg: Design

**Zweck:** Eine Entdecker-Karte für militärische und militärhistorische Orte in und um Hamburg. Vom Auftraggeber am 24.12.2026 freigegeben. Das genannte Vorbild „Undercurrent“ konnten wir nicht identifizieren; der Entwurf ist eigenständig.

## Ziele
- Eigene deutschsprachige Seite `/hamburg` mit eigenem Look; die Musik-Karte auf `/` bleibt unverändert.
- Hamburg plus rund 100 km Umkreis, zum Start 40 bis 60 Orte.
- Zwei Abschnitte: „Heute“ (besuchbare Orte und die bekannten Bundeswehr-Standorte) und „Historische Orte“ (alles Vergangene).
- Kategorien: Bunker, Museen, Bundeswehr, Schauplätze, Gedenkorte.
- Pro Ort: Geschichte, Zeitraum, heutige Nutzung, Besuchbarkeit, Quelle; Foto, wo eines frei verfügbar ist.
- Suche, Kategorie-Filter, Zeitregler (1900 bis heute), „in meiner Nähe“, Hell/Dunkel, Handy-Ansicht, teilbare Links.

## Nicht-Ziele und Grenzen
- Keine Angriffsziele, Schwachstellen, Sicherheitsdetails, Truppenbewegungen oder Bewertungen von Zielen.
- Aktive Bundeswehr-Standorte: nur öffentlich dokumentierte. Name, allgemeine Aufgabe, ungefähre Lage (auf 2 Nachkommastellen gerundet, etwa 1 km). Kein Street View, keine Route, kein Foto.
- Gedenkorte werden sachlich dargestellt.
- Der Standort des Nutzers bleibt im Browser.

## Ansätze
1. **Eigene Seite im bestehenden Projekt** (gewählt): nutzt Mapbox, Themes und Hosting mit; später abtrennbar.
2. Orte als neue Kategorie in die Musik-Karte: weniger Arbeit, vermischt aber zwei Themen und zwei Datenmodelle.
3. Neues, getrenntes Projekt: sauberste Trennung, aber doppelte Einrichtung.

## Zeitregler
Ein Ort ist im Jahr J sichtbar, wenn er spätestens in J entstanden ist (`von <= J`). Ältere Orte (vor 1900) sind immer sichtbar. „Heute“ zeigt alles.

## Dem Umsetzer überlassen
Farben, Abstände, genaue Ortsauswahl, Texte.
