# Militärorte Hamburg Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Entdecker-Karte `/hamburg` mit 40 bis 60 belegten Orten.

**Architecture:** Reine Logik in `src/lib/hamburg.ts` (testbar ohne Browser), Daten in `src/data/hamburg/sites.ts`, UI in `src/components/hamburg/`. Die Musik-Karte wird nicht angefasst.

**Tech Stack:** Next 16, React 19, Mapbox GL, Tailwind 4; Tests mit `node --test` (keine neue Abhängigkeit).

**Spec:** `docs/superpowers/specs/2026-12-24-hamburg-militaergeschichte-design.md`

## Global Constraints
- Oberfläche auf Deutsch. `/` unverändert.
- Aktive Standorte: Koordinaten auf 2 Nachkommastellen, kein Foto, keine Route, kein Street View.
- Jeder Ort hat eine https-Quelle und liegt höchstens 110 km von 53.55, 9.99.

## Review Focus
- Unbekannte ID in `?ort=`: Karte startet normal.
- Gewählter Ort wird durch Filter oder Zeitregler ausgeblendet: Panel schließt.
- Standortfreigabe verweigert: verständliche Meldung.
- Suche mit Umlauten oder „ae“/„ss“ findet trotzdem.
- Kein Treffer: Hinweis statt leerer Liste.

### Task 1: Logik und Daten
**Files:** `src/lib/hamburg.ts`, `src/data/hamburg/sites.ts`, `tests/hamburg.test.ts`, `package.json` (Skript `test`)

**Produces:** `Category`, `Site`, `distanceKm(a, b)`, `normalize(s)`, `filterSites(sites, {category, year, query})`, `nearest(sites, pos, limit)`, `findSite(sites, id)`, `SITES`

- [ ] Fehlschlagende Tests für die Logik und die Datenregeln oben schreiben
- [ ] Logik umsetzen, Orte aus Quellen zusammenstellen, Tests grün
- [ ] Commit

### Task 2: Seite
**Files:** `src/app/hamburg/page.tsx`, `src/components/hamburg/{HamburgApp,HamburgMap,SitePanel}.tsx`, `src/app/sitemap.ts`

**Consumes:** alles aus Task 1

- [ ] Karte mit Clustern, die nur sichtbare Orte zählen
- [ ] Filter, Suche, Liste, Zeitregler, Panel, Standort, Theme, `?ort=`
- [ ] Commit

### Task 3: Prüfung
- [ ] `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`
- [ ] Browser-Durchlauf Desktop und Handy inklusive Review Focus
- [ ] Push und Entwurfs-PR
