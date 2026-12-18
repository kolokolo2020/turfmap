# Infra-Radar – Konzept & Bauplan

> Arbeitstitel. Idee: „Flightradar für Infrastruktur“ – eine Karte bzw. ein Radar,
> auf dem man in einer Großstadt sieht, **welche großen elektrischen /
> elektronischen Anlagen** um einen herum stehen: Solarparks, Windräder,
> Umspannwerke, Hochspannungsmasten, Funkmasten, Rechenzentren,
> Ladesäulen, Batteriespeicher … – antippen und erfahren, was das Objekt ist.

---

## 1. Der wichtigste Unterschied zu Flightradar

Flightradar lebt von **Live-Signalen**: Flugzeuge senden selbst ihre Position
(ADS-B), tausende Empfänger fangen das auf.

Infrastruktur **sendet nichts** und bewegt sich nicht. Deshalb besteht die App
aus zwei Schichten:

| Schicht | Inhalt | Quelle |
|---|---|---|
| **Statisch (Kern)** | Wo steht was, was ist es, wie groß, Betreiber, Baujahr | Offene Register & OpenStreetMap |
| **Live (Bonus)** | Was passiert gerade: Solar-Erzeugung jetzt, Wind-Leistung, freie Ladesäulen, Netzlast | Echtzeit-APIs |

Das „Radar-Gefühl“ entsteht durch die **Ansicht** (Sweep um den eigenen
Standort, Kompass, später AR) und die Live-Schicht – nicht durch bewegte Objekte.

---

## 2. Objekt-Kategorien (MVP-Auswahl)

| Kategorie | Beispiele | Hauptquelle |
|---|---|---|
| ☀️ Solar | Solarparks, große Dachanlagen | MaStR, OSM `generator:source=solar` |
| 🌬️ Wind | Windräder, Windparks | MaStR, OSM `generator:source=wind` |
| 🔋 Speicher | Batteriegroßspeicher | MaStR |
| ⚡ Netz | Umspannwerke, Hochspannungsleitungen & -masten | OSM `power=substation/line/tower` |
| 🏭 Kraftwerke | Gas, Kohle, Biomasse, Müllheizkraftwerk | MaStR, OSM `power=plant` |
| 📡 Funk | Mobilfunk-, Rundfunk-, Richtfunkmasten | BNetzA EMF-Datenportal, OSM `tower:type=communication`, OpenCelliD |
| 🖥️ Rechenzentren | Data Center | OSM `telecom=data_center`, Betreiberlisten |
| 🔌 Laden | Schnellladeparks / Ladesäulen | BNetzA Ladesäulenregister, OSM `amenity=charging_station` |

Später erweiterbar: Straßenbahn-Gleichrichterwerke, Fernwärme, Wasserstoff-Elektrolyseure,
Glasfaser-Knoten, Satelliten-Bodenstationen.

---

## 3. Datenquellen im Detail

### Statisch
- **OpenStreetMap** (weltweit, Lizenz ODbL → Namensnennung + Share-Alike für die Datenbank)
  - Abfrage klein: **Overpass API**; groß: Geofabrik-Extrakt (`.osm.pbf`) + `osmium tags-filter`.
  - Vorbild für Darstellung: *OpenInfraMap* (zeigt OSM-Stromnetz/Telekom).
- **Marktstammdatenregister (MaStR)** der Bundesnetzagentur
  - *Jede* Strom-Erzeugungs- und Speichereinheit in Deutschland, inkl. Leistung,
    Inbetriebnahme, Energieträger, oft Koordinaten (bei großen Anlagen).
  - Täglicher Gesamtexport als XML (Open Data, DL-DE-BY 2.0). Python-Tool: `open-mastr`.
- **BNetzA Ladesäulenregister** – CSV aller öffentlich gemeldeten Ladepunkte.
- **BNetzA EMF-Datenportal** – Standorte genehmigter Funkanlagen (Standortbescheinigungen).
- **OpenCelliD** – Mobilfunkzellen (geschätzte Positionen, CC BY-SA).
- Für andere Länder später: UK REPD, US EIA-860, Global Power Plant Database (WRI).

### Live
- **SMARD.de** (BNetzA) / **ENTSO-E Transparency** – Erzeugung & Last, aktuell je Energieträger.
- **Open-Meteo** – Sonneneinstrahlung & Wind am Standort → geschätzte *aktuelle*
  Leistung jeder Solar-/Windanlage (installierte Leistung × Wetterfaktor).
- **Ladesäulen-Belegung** – über Roaming-Plattformen/OCPI (meist mit Vertrag) oder Betreiber-APIs.

> ⚠️ Lizenzen vor Launch einzeln prüfen und Quellen im Impressum/„Über“-Dialog nennen.

---

## 4. Architektur

```
 ┌──────────────── Daten-Pipeline (nächtlich, GitHub Action / Cron) ───────────────┐
 │  OSM-Extrakt ─┐                                                                  │
 │  MaStR-XML  ──┼─► Normalisieren & Zusammenführen ─► GeoJSON ─► tippecanoe ─► PMTiles │
 │  Register   ──┘      (einheitliches Schema, Dedupe)                    │         │
 └────────────────────────────────────────────────────────────────────────┼────────┘
                                                                          ▼
                                                     Objekt-Storage (R2 / S3, CDN)
                                                                          │
 ┌──────────── Web-App (Next.js, dieses Repo-Setup) ──────────────────────┼────────┐
 │  Kartenansicht (Mapbox GL / MapLibre) ◄── Vektor-Tiles ────────────────┘        │
 │  Radar-Ansicht (Geolocation + Kompass)                                          │
 │  Detail-Panel ◄── /api/asset/[id] ◄── Postgres + PostGIS (Details, Suche)       │
 │  Live-Werte   ◄── /api/live/...   ◄── SMARD / Open-Meteo (mit Cache)            │
 └─────────────────────────────────────────────────────────────────────────────────┘
```

**Warum Vektor-Tiles statt einer großen JSON-Datei?** Allein Deutschland hat
> 4 Mio. Solaranlagen im MaStR und > 100.000 Ladepunkte. Das aktuelle Turf-Muster
(alle Punkte als TS-Datei im Bundle) skaliert dafür nicht. PMTiles = eine Datei
auf einem CDN, die Karte lädt nur den sichtbaren Ausschnitt.

### Tech-Stack (Vorschlag – nutzt, was hier schon läuft)
- **Frontend:** Next.js 16 + React 19 + Tailwind 4 (wie Turf), `mapbox-gl`
  oder kostenlos **MapLibre GL** + `pmtiles`-Protokoll.
- **Daten-Pipeline:** Python (`open-mastr`, `osmium`, `geopandas`) + `tippecanoe`.
- **Datenbank:** Postgres + PostGIS (z. B. Supabase/Neon) für Detailseiten,
  Volltextsuche und „was ist im Umkreis von 500 m?“-Abfragen.
- **Hosting:** Vercel (App) + Cloudflare R2 (Tiles).
- **Mobil:** zuerst PWA (Geolocation + Kompass gehen im Browser), später
  React Native/Expo, wenn AR-Kamera gewünscht ist.

### Einheitliches Datenmodell
```ts
type AssetCategory =
  | "solar" | "wind" | "storage" | "plant" | "substation"
  | "power_line" | "telecom_mast" | "data_center" | "charging";

interface Asset {
  id: string;               // z. B. "mastr:SEE912345678" oder "osm:node/123"
  category: AssetCategory;
  name?: string;
  lat: number; lng: number; // bei Linien/Flächen: Schwerpunkt; Geometrie separat in Tiles
  capacityKw?: number;      // installierte Leistung
  voltageKv?: number;       // Netz
  operator?: string;
  commissioned?: string;    // ISO-Datum
  height_m?: number;        // Masten, Windräder
  sources: { name: string; url?: string; license: string }[];
}
```

---

## 5. Kern-Features & Screens

1. **Karte** – farbige Symbole je Kategorie, Clustering, Filterleiste (Kategorien an/aus),
   Hochspannungsleitungen als Linien (farbig nach Spannung).
2. **Radar-Modus** – Standort per GPS, kreisförmige Ansicht 500 m / 2 km / 10 km,
   rotierender Sweep, Objekte als Blips; mit Handy-Kompass dreht sich das Radar mit.
   Liste „In der Nähe“ sortiert nach Entfernung.
3. **„Was ist das?“** – Handy auf ein Objekt richten → App nimmt Richtung (Kompass)
   + Standort und zeigt das wahrscheinlichste Objekt in dieser Blickrichtung
   (Ray-Cast gegen Objekte im Umkreis). Das ist der Flightradar-„AR“-Moment, ohne
   Bilderkennung.
4. **Detail-Panel** – Typ, Leistung, Betreiber, Baujahr, Erklärung „Was macht ein
   Umspannwerk?“, Live-Wert („erzeugt gerade ca. 3,2 MW“), Quellen.
5. **Stadt-Statistik** – „München: 412 MW Solar, 38 Umspannwerke, 1.950 Ladepunkte“.
6. **Suche** – nach Name, Betreiber, Adresse.

Später: Kamera-AR-Overlay, Zeitslider (Ausbau der Solarenergie seit 2000 – das
Turf-`TimeSlider` lässt sich dafür wiederverwenden), Push „neuer Solarpark in deiner Nähe“,
Community-Meldungen für fehlende Objekte (→ zurück nach OSM).

---

## 6. Sicherheit & Recht (wichtig!)

Stromnetz und Telekommunikation zählen zu **kritischer Infrastruktur (KRITIS)**.
- Nur **bereits öffentlich zugängliche** Daten zeigen, nichts selbst erheben,
  was nicht öffentlich ist.
- Keine Darstellung von Schwachstellen, Zugängen, Schaltplänen oder
  „Single Points of Failure“-Analysen; keine Netztopologie-Auswertung, die über
  die Quelldaten hinausgeht.
- Kleine private Anlagen (Balkonkraftwerk, Hausdach) **nicht punktgenau**
  zeigen → nur aggregiert (Datenschutz: Rückschluss auf Personen). MaStR zeigt
  bei Kleinanlagen ohnehin nur PLZ/Ort.
- Lizenzen einhalten (ODbL-Namensnennung, DL-DE-BY, CC BY-SA).
- Disclaimer: Angaben ohne Gewähr, Daten können veraltet sein.

---

## 7. Fahrplan

| Phase | Dauer (grob) | Ergebnis |
|---|---|---|
| **0 – Prototyp** | 1 Woche | Eine Stadt (z. B. Berlin), Overpass-Abfrage → GeoJSON, Karte mit 4 Kategorien, Detail-Panel. Basiert auf dem Turf-Karten-Code. |
| **1 – Echte Daten** | 2–3 Wochen | Pipeline OSM + MaStR + Ladesäulenregister für ganz Deutschland, PMTiles auf R2, Filter, Suche. |
| **2 – Radar** | 2 Wochen | GPS-Radar-Ansicht, Kompass, „In der Nähe“-Liste, „Was ist das?“-Zeigemodus, PWA. |
| **3 – Live** | 2 Wochen | Geschätzte Live-Leistung Solar/Wind, SMARD-Strommix der Region, Stadt-Statistiken. |
| **4 – App & mehr Länder** | offen | Expo-App mit Kamera-AR, weitere Länder (UK, USA), Community-Beiträge. |

### Konkrete erste Schritte
1. Entscheiden: **eigenes Repo** (empfohlen, damit Turf sauber bleibt) – Karten-,
   Such- und Panel-Komponenten aus Turf übernehmen.
2. Overpass-Testabfrage für Berlin (Beispiel unten) laufen lassen, Ergebnis ansehen.
3. MaStR-Export mit `open-mastr` laden und auf Einheiten mit Koordinaten > 100 kW filtern.
4. `Asset`-Schema festlegen, Konverter für beide Quellen schreiben.
5. Karte mit Kategorie-Layern bauen, dann Radar-Ansicht.

```overpassql
// Beispiel: Stromnetz, Solar, Wind, Funkmasten, Rechenzentren in Berlin
[out:json][timeout:120];
area["name"="Berlin"]["admin_level"="4"]->.a;
(
  nwr["power"~"substation|plant"](area.a);
  nwr["power"="generator"]["generator:source"~"solar|wind"](area.a);
  nwr["man_made"~"mast|tower"]["tower:type"="communication"](area.a);
  nwr["telecom"="data_center"](area.a);
  way["power"="line"](area.a);
);
out center tags;
```

---

## 8. Offene Fragen an dich

- Zielgruppe: Neugierige/Bildung, Energie-Fans, oder professionell (Planer, Journalisten)?
- Start nur Deutschland / eine Stadt, oder gleich mehrere Länder?
- Web-App zuerst (schnell, nutzt dieses Setup) oder direkt native App?
- Soll es Geld verdienen (Pro-Abo wie Flightradar, z. B. Live-Daten & Export) oder Open Source?

---

## 9. Stand Prototyp (Phase 0)

Läuft unter **`/radar`** in dieser App (später in ein eigenes Repo umziehbar).

| Datei | Aufgabe |
|---|---|
| `src/lib/infra/overpass.ts` | Overpass-Abfrage bauen, OSM-Tags → Kategorien & Steckbrief-Fakten |
| `src/lib/infra/geo.ts` | Entfernung, Richtung, Radarringe, festes 0,1°-Raster |
| `src/lib/infra/radar.ts` | „In der Nähe“ und „Worauf zeige ich?“ |
| `src/app/api/infra/route.ts` | `GET /api/infra?cell=134_525` – holt eine Rasterzelle von Overpass, CDN-Cache 24 h |
| `src/components/radar/*` | Karte, Filter, Radar-Sweep, Kompass-Zeigemodus, Detail-Panel |

- Daten werden ab Zoom 12 zellweise nachgeladen (max. 2 parallel, Overpass-freundlich).
- Kleine unbenannte Solarflächen (< 500 m²), private Ladepunkte und
  Trafohäuschen (`minor_distribution`) werden bewusst ausgeblendet.
- Tests: `npm test`. Andere Overpass-Instanz: Umgebungsvariable `OVERPASS_URL`.
