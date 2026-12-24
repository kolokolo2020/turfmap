export type Category = "bunker" | "museum" | "bundeswehr" | "historisch" | "gedenkort";
export type Section = "heute" | "historisch";
export type Visit = "offen" | "aussen" | "nicht";

export interface Site {
  id: string;
  name: string;
  place: string;
  category: Category;
  // Active Bundeswehr sites are deliberately rounded to 2 decimals (~1 km)
  // and never carry a photo, route or Street View link.
  lat: number;
  lng: number;
  from: number;      // first relevant year — drives the time slider
  era: string;       // human-readable period
  summary: string;
  today: string;     // current use
  visit: Visit;
  source: string;
  image?: { src: string; credit: string; page: string };
}

export interface Tour {
  id: string;
  name: string;
  intro: string;
  mode: "walking" | "driving";
  stops: string[]; // site ids, in order
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface SiteFilter {
  category: Category | "alle";
  year: number;
  query: string;
}

export const CATEGORIES: Record<Category, { label: string; one: string }> = {
  bunker: { label: "Bunker", one: "Bunker" },
  museum: { label: "Museen", one: "Museum" },
  bundeswehr: { label: "Bundeswehr", one: "Bundeswehr-Standort" },
  historisch: { label: "Schauplätze", one: "Schauplatz" },
  gedenkort: { label: "Gedenkorte", one: "Gedenkort" },
};

export const VISIT_LABELS: Record<Visit, string> = {
  offen: "Besuch möglich, Öffnungszeiten vorher prüfen",
  aussen: "Nur von außen oder im Gelände zu sehen",
  nicht: "Kein Besuchsziel, nicht frei zugänglich",
};

export const SECTIONS: Record<Section, string> = {
  heute: "Heute",
  historisch: "Historische Orte",
};

// "Heute" holds places people can visit now plus the publicly known Bundeswehr
// sites. Everything else is a place of the past.
export function sectionOf(s: Site): Section {
  return s.visit === "offen" || s.category === "bundeswehr" ? "heute" : "historisch";
}

export const MIN_YEAR = 1900;

// Lets "glueckstadt" and "strasse" match "Glückstadt" and "Straße".
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .trim();
}

export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function filterSites(sites: Site[], { category, year, query }: SiteFilter): Site[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return sites.filter((s) => {
    if (category !== "alle" && s.category !== category) return false;
    if (s.from > year) return false;
    const text = normalize(`${s.name} ${s.place} ${CATEGORIES[s.category].label}`);
    return words.every((w) => text.includes(w));
  });
}

export function nearest(sites: Site[], pos: LatLng, limit: number): { site: Site; km: number }[] {
  return sites
    .map((site) => ({ site, km: distanceKm(pos, site) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}

// Straight lines between the stops, stretched by a typical detour factor.
export function tourEstimate(stops: LatLng[], mode: Tour["mode"]): { km: number; hours: number } {
  const line = stops.slice(1).reduce((sum, s, i) => sum + distanceKm(stops[i], s), 0);
  const km = Math.round(line * 1.3);
  return { km, hours: Math.max(0.5, Math.round((km / (mode === "walking" ? 4.5 : 55)) * 2) / 2) };
}

export function directionsUrl(stops: LatLng[], mode: Tour["mode"]): string {
  const at = (s: LatLng) => `${s.lat},${s.lng}`;
  const q = new URLSearchParams({
    api: "1",
    origin: at(stops[0]),
    destination: at(stops[stops.length - 1]),
    waypoints: stops.slice(1, -1).map(at).join("|"),
    travelmode: mode,
  });
  return `https://www.google.com/maps/dir/?${q}`;
}

// Saved places: site id -> already visited?
export type Marks = Record<string, boolean>;

export function parseMarks(raw: string | null): Marks {
  try {
    const data: unknown = JSON.parse(raw ?? "{}");
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === "boolean"));
  } catch {
    return {};
  }
}

export function toggleSaved(marks: Marks, id: string): Marks {
  if (!(id in marks)) return { ...marks, [id]: false };
  return Object.fromEntries(Object.entries(marks).filter(([k]) => k !== id));
}

// Ticking a place off also saves it.
export function toggleVisited(marks: Marks, id: string): Marks {
  return { ...marks, [id]: !marks[id] };
}

export function findSite(sites: Site[], id: string | null): Site | null {
  return sites.find((s) => s.id === id) ?? null;
}
