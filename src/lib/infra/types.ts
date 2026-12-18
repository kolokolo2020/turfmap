export type AssetCategory =
  | "solar"
  | "wind"
  | "storage"
  | "plant"
  | "substation"
  | "telecom"
  | "data_center"
  | "charging";

export interface Fact {
  label: string;
  value: string;
}

/** One piece of infrastructure, reduced to a point (areas use their centre). */
export interface Asset {
  id: string; // "osm:way/123"
  category: AssetCategory;
  name?: string;
  operator?: string;
  lat: number;
  lng: number;
  capacityKw?: number;
  facts: Fact[];
  sourceUrl: string;
}

/** A high-voltage power line, drawn as a line on the map. */
export interface PowerLine {
  id: string;
  voltageKv?: number;
  name?: string;
  operator?: string;
  coords: [number, number][]; // [lng, lat]
}

export interface InfraCell {
  assets: Asset[];
  lines: PowerLine[];
}

/** [west, south, east, north] */
export type BBox = [number, number, number, number];
