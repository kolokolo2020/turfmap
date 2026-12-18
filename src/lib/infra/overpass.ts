import type { Asset, AssetCategory, BBox, Fact, InfraCell, PowerLine } from "./types";
import { bboxAreaM2 } from "./geo";

type Tags = Record<string, string>;

interface Bounds {
  minlat: number;
  minlon: number;
  maxlat: number;
  maxlon: number;
}

export interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  bounds?: Bounds;
  geometry?: ({ lat: number; lon: number } | null)[];
  tags?: Tags;
}

export interface OverpassResponse {
  elements: OverpassElement[];
  remark?: string;
}

/**
 * Areas below this size without a name are treated as rooftop / private
 * installations and left out: they are not "large infrastructure", and pinning
 * them exactly would point at people's homes.
 */
export const MIN_SOLAR_AREA_M2 = 500;

export function buildQuery([w, s, e, n]: BBox): string {
  return `[out:json][timeout:25][bbox:${s},${w},${n},${e}];
(
  nwr["power"~"^(plant|substation)$"];
  nw["power"="generator"]["generator:source"="wind"];
  wr["power"="generator"]["generator:source"~"^(solar|battery)$"];
  nwr["man_made"~"^(mast|tower)$"]["tower:type"="communication"];
  nwr["telecom"="data_center"];
  wr["building"="data_center"];
  nwr["amenity"="charging_station"];
);
out tags bb;
way["power"="line"];
out tags geom;`;
}

// ---------- tag parsing ----------

/** "5 MW", "750kW", "1,2 MWp" → kW. Anything else (e.g. "yes") → undefined. */
export function parsePowerKw(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const m = value.trim().match(/^([\d.,]+)\s*(W|kW|MW|GW)p?$/i);
  if (!m) return undefined;
  const num = parseFloat(m[1].replace(",", "."));
  if (!Number.isFinite(num)) return undefined;
  const unit = m[2].toLowerCase();
  const factor = unit === "w" ? 0.001 : unit === "kw" ? 1 : unit === "mw" ? 1000 : 1_000_000;
  return num * factor;
}

/** "380000;110000" → 380 (highest voltage, in kV). */
export function parseVoltageKv(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const volts = value
    .split(";")
    .map((v) => parseFloat(v))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (volts.length === 0) return undefined;
  return Math.max(...volts) / 1000;
}

/** "120 m", "120" → 120 */
export function parseMeters(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const m = value.trim().match(/^([\d.,]+)\s*(m)?$/);
  if (!m) return undefined;
  const num = parseFloat(m[1].replace(",", "."));
  return Number.isFinite(num) ? num : undefined;
}

export function formatPower(kw: number): string {
  if (kw >= 1000) return `${(kw / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MW`;
  return `${kw.toLocaleString("de-DE", { maximumFractionDigits: 1 })} kW`;
}

// ---------- classification ----------

export function classify(tags: Tags): AssetCategory | null {
  const power = tags.power;
  if (power === "substation") {
    // Street-corner transformer kiosks: thousands per city, not "large" infrastructure.
    if (tags.substation === "minor_distribution") return null;
    return "substation";
  }
  if (power === "plant" || power === "generator") {
    const source = tags["plant:source"] ?? tags["generator:source"];
    if (source === "solar") return "solar";
    if (source === "wind") return "wind";
    if (source === "battery") return "storage";
    if (power === "plant") return "plant";
    return null;
  }
  if (
    (tags.man_made === "mast" || tags.man_made === "tower") &&
    tags["tower:type"] === "communication"
  ) {
    return "telecom";
  }
  if (tags.telecom === "data_center" || tags.building === "data_center") return "data_center";
  if (tags.amenity === "charging_station") {
    if (tags.access === "private" || tags.access === "no") return null;
    return "charging";
  }
  return null;
}

const SOURCE_LABELS: Record<string, string> = {
  gas: "Erdgas",
  coal: "Kohle",
  biomass: "Biomasse",
  biogas: "Biogas",
  waste: "Abfall",
  hydro: "Wasserkraft",
  nuclear: "Kernkraft",
  oil: "Öl",
  diesel: "Diesel",
  geothermal: "Geothermie",
  solar: "Sonne",
  wind: "Wind",
  battery: "Batterie",
};

function buildFacts(category: AssetCategory, tags: Tags): { facts: Fact[]; capacityKw?: number } {
  const facts: Fact[] = [];
  const add = (label: string, value: string | undefined) => {
    if (value) facts.push({ label, value });
  };

  const capacityKw =
    parsePowerKw(tags["plant:output:electricity"]) ??
    parsePowerKw(tags["generator:output:electricity"]);
  if (capacityKw !== undefined) add("Leistung", formatPower(capacityKw));

  if (category === "plant") {
    const src = tags["plant:source"] ?? tags["generator:source"];
    if (src) add("Energieträger", src.split(";").map((s) => SOURCE_LABELS[s] ?? s).join(", "));
  }

  if (category === "substation") {
    const kv = parseVoltageKv(tags.voltage);
    if (kv !== undefined) {
      const all = tags.voltage
        .split(";")
        .map((v) => parseFloat(v) / 1000)
        .filter((v) => Number.isFinite(v) && v > 0)
        .map((v) => `${v.toLocaleString("de-DE")} kV`);
      add("Spannung", all.join(" / "));
    }
    const kinds: Record<string, string> = {
      transmission: "Übertragungsnetz",
      distribution: "Verteilnetz",
      traction: "Bahnstrom",
      industrial: "Industrie",
      converter: "Konverter (HGÜ)",
    };
    add("Typ", kinds[tags.substation] ?? tags.substation);
  }

  if (category === "wind") {
    add("Hersteller", tags.manufacturer);
    add("Modell", tags.model ?? tags["generator:model"]);
    const hub = parseMeters(tags.height ?? tags["height:hub"]);
    if (hub) add("Höhe", `${hub} m`);
    const rotor = parseMeters(tags["rotor:diameter"]);
    if (rotor) add("Rotordurchmesser", `${rotor} m`);
  }

  if (category === "telecom") {
    const uses: string[] = [];
    if (tags["communication:mobile_phone"] === "yes") uses.push("Mobilfunk");
    if (tags["communication:radio"] === "yes") uses.push("Radio");
    if (tags["communication:television"] === "yes") uses.push("Fernsehen");
    if (tags["communication:microwave"] === "yes") uses.push("Richtfunk");
    if (uses.length) add("Nutzung", uses.join(", "));
    const h = parseMeters(tags.height);
    if (h) add("Höhe", `${h} m`);
  }

  if (category === "charging") {
    add("Ladeplätze", tags.capacity);
    const outputs = Object.entries(tags)
      .filter(([k]) => /^socket:[^:]+:output$/.test(k))
      .map(([, v]) => parsePowerKw(v))
      .filter((v): v is number => v !== undefined);
    if (outputs.length) add("Max. Ladeleistung", formatPower(Math.max(...outputs)));
    add("Netzwerk", tags.network);
  }

  if (category === "data_center") {
    add("Betreiber-Website", tags.website);
  }

  add("Betreiber", tags.operator);
  add("In Betrieb seit", tags.start_date);

  return { facts, capacityKw };
}

// ---------- parsing ----------

function centerOf(el: OverpassElement): { lat: number; lng: number } | null {
  if (el.type === "node" && el.lat !== undefined && el.lon !== undefined) {
    return { lat: el.lat, lng: el.lon };
  }
  if (el.bounds) {
    return {
      lat: (el.bounds.minlat + el.bounds.maxlat) / 2,
      lng: (el.bounds.minlon + el.bounds.maxlon) / 2,
    };
  }
  return null;
}

function inside(p: { lat: number; lng: number }, b: Bounds): boolean {
  return p.lat >= b.minlat && p.lat <= b.maxlat && p.lng >= b.minlon && p.lng <= b.maxlon;
}

export function parseOverpass(json: OverpassResponse): InfraCell {
  const assets: Asset[] = [];
  const lines: PowerLine[] = [];
  const solarPlantBounds: Bounds[] = [];
  const solarGenerators: { asset: Asset }[] = [];

  for (const el of json.elements) {
    const tags = el.tags ?? {};

    if (el.type === "way" && tags.power === "line") {
      const coords = (el.geometry ?? [])
        .filter((g): g is { lat: number; lon: number } => g !== null)
        .map((g) => [g.lon, g.lat] as [number, number]);
      if (coords.length < 2) continue;
      lines.push({
        id: `osm:way/${el.id}`,
        voltageKv: parseVoltageKv(tags.voltage),
        name: tags.name,
        operator: tags.operator,
        coords,
      });
      continue;
    }

    const category = classify(tags);
    if (!category) continue;
    const center = centerOf(el);
    if (!center) continue;

    if (category === "solar") {
      const area = el.bounds
        ? bboxAreaM2(el.bounds.minlat, el.bounds.minlon, el.bounds.maxlat, el.bounds.maxlon)
        : 0;
      if (area < MIN_SOLAR_AREA_M2 && !tags.name) continue;
    }

    const { facts, capacityKw } = buildFacts(category, tags);
    const asset: Asset = {
      id: `osm:${el.type}/${el.id}`,
      category,
      name: tags.name ?? tags["name:de"],
      operator: tags.operator,
      lat: center.lat,
      lng: center.lng,
      capacityKw,
      facts,
      sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
    };

    if (category === "solar" && tags.power === "plant" && el.bounds) {
      solarPlantBounds.push(el.bounds);
    }
    if (category === "solar" && tags.power === "generator") {
      solarGenerators.push({ asset });
      continue;
    }
    assets.push(asset);
  }

  // Panel rows inside a mapped solar park would otherwise show up as dozens of
  // separate pins on top of the park itself.
  for (const { asset } of solarGenerators) {
    if (!solarPlantBounds.some((b) => inside(asset, b))) assets.push(asset);
  }

  return { assets, lines };
}
