import { angleDiff, bearingDeg, distanceM } from "./geo";
import type { Asset } from "./types";

export interface NearbyAsset {
  asset: Asset;
  distance: number; // metres
  bearing: number; // degrees from north
}

/** Assets within `radiusM` of `origin`, nearest first. */
export function nearby(
  assets: Asset[],
  origin: { lat: number; lng: number },
  radiusM: number,
): NearbyAsset[] {
  const out: NearbyAsset[] = [];
  for (const asset of assets) {
    const distance = distanceM(origin.lat, origin.lng, asset.lat, asset.lng);
    if (distance > radiusM) continue;
    out.push({ asset, distance, bearing: bearingDeg(origin.lat, origin.lng, asset.lat, asset.lng) });
  }
  return out.sort((a, b) => a.distance - b.distance);
}

/**
 * "What am I pointing at?" — the asset that best lines up with the phone's
 * heading. Angular error matters more than distance, but a big object a bit
 * off-axis beats one far behind it on the exact line.
 */
export function pointedAsset(
  candidates: NearbyAsset[],
  heading: number,
  halfAngle = 15,
): NearbyAsset | null {
  let best: NearbyAsset | null = null;
  let bestScore = Infinity;
  const maxDist = Math.max(1, ...candidates.map((c) => c.distance));
  for (const c of candidates) {
    const off = angleDiff(c.bearing, heading);
    if (off > halfAngle) continue;
    const score = off / halfAngle + (0.5 * c.distance) / maxDist;
    if (score < bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}
