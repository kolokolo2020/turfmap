import type { BBox } from "./types";

const R = 6371008.8; // mean Earth radius, metres
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Initial bearing from point 1 to point 2, degrees clockwise from north (0–360). */
export function bearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const y = Math.sin(rad(lng2 - lng1)) * Math.cos(rad(lat2));
  const x =
    Math.cos(rad(lat1)) * Math.sin(rad(lat2)) -
    Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lng2 - lng1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Smallest absolute difference between two headings (0–180). */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360) + 360) % 360;
  return d > 180 ? 360 - d : d;
}

const COMPASS = ["N", "NO", "O", "SO", "S", "SW", "W", "NW"];
export function compassLabel(bearing: number): string {
  return COMPASS[Math.round(bearing / 45) % 8];
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",")} km`;
}

/** Point reached by going `distM` metres from a start point on a bearing. */
export function destination(lat: number, lng: number, distM: number, bearing: number): [number, number] {
  const d = distM / R;
  const b = rad(bearing);
  const lat2 = Math.asin(Math.sin(rad(lat)) * Math.cos(d) + Math.cos(rad(lat)) * Math.sin(d) * Math.cos(b));
  const lng2 =
    rad(lng) +
    Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(rad(lat)), Math.cos(d) - Math.sin(rad(lat)) * Math.sin(lat2));
  return [deg(lng2), deg(lat2)];
}

/** Closed ring approximating a circle, for drawing radar range rings. */
export function circleRing(lat: number, lng: number, radiusM: number, steps = 64): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) ring.push(destination(lat, lng, radiusM, (360 * i) / steps));
  return ring;
}

/** Closed polygon of a pie slice — the "where the phone points" cone. */
export function sector(
  lat: number,
  lng: number,
  radiusM: number,
  heading: number,
  halfAngle: number,
  steps = 12,
): [number, number][] {
  const ring: [number, number][] = [[lng, lat]];
  for (let i = 0; i <= steps; i++) {
    ring.push(destination(lat, lng, radiusM, heading - halfAngle + (2 * halfAngle * i) / steps));
  }
  ring.push([lng, lat]);
  return ring;
}

/**
 * Fixed grid cells that cover a viewport. Cells have stable coordinates so the
 * same cell is fetched (and cached) whichever way the map was panned.
 */
export const CELL_SIZE = 0.1;

export function cellKey(x: number, y: number): string {
  return `${x}_${y}`;
}

export function cellsForBBox([w, s, e, n]: BBox, size = CELL_SIZE): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  const idx = (v: number) => Math.floor(v / size + 1e-9); // 13.3 / 0.1 = 132.999…
  for (let x = idx(w); x <= idx(e); x++) {
    for (let y = idx(s); y <= idx(n); y++) {
      cells.push({ x, y });
    }
  }
  return cells;
}

export function cellBBox(x: number, y: number, size = CELL_SIZE): BBox {
  const r = (v: number) => Math.round(v * 1e6) / 1e6;
  return [r(x * size), r(y * size), r((x + 1) * size), r((y + 1) * size)];
}

/** Rough area in m² of a lat/lng bounding box. */
export function bboxAreaM2(minLat: number, minLng: number, maxLat: number, maxLng: number): number {
  const h = distanceM(minLat, minLng, maxLat, minLng);
  const midLat = (minLat + maxLat) / 2;
  const w = distanceM(midLat, minLng, midLat, maxLng);
  return h * w;
}
