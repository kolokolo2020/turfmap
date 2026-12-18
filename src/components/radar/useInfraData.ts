"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cellKey, cellsForBBox } from "@/lib/infra/geo";
import type { Asset, BBox, InfraCell, PowerLine } from "@/lib/infra/types";

/** Below this zoom a viewport covers too many cells to load on demand. */
export const MIN_DATA_ZOOM = 12;
const MAX_CELLS = 16;
/** Overpass allows few parallel requests per client; stay polite. */
const CONCURRENCY = 2;
const RETRY_AFTER_MS = 30_000;

export interface MapView {
  bbox: BBox;
  zoom: number;
  center: { lat: number; lng: number };
}

export interface InfraData {
  assets: Asset[];
  lines: PowerLine[];
  loading: number;
  error: string | null;
  /** true when the user must zoom in before anything loads */
  zoomedOut: boolean;
}

/**
 * Loads infrastructure for the visible map area, one fixed grid cell at a
 * time, nearest-to-centre first. Cells are kept once loaded, so panning back
 * is instant.
 */
export function useInfraData(view: MapView | null): InfraData {
  const [cells, setCells] = useState<Map<string, InfraCell>>(() => new Map());
  const [loading, setLoading] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const queue = useRef<string[]>([]);
  const inflight = useRef(new Set<string>());
  const loaded = useRef(new Set<string>());
  const failedAt = useRef(new Map<string, number>());
  const active = useRef(0);

  const wanted = useMemo(() => {
    if (!view || view.zoom < MIN_DATA_ZOOM) return null;
    const list = cellsForBBox(view.bbox);
    if (list.length > MAX_CELLS) return null;
    const cx = view.center.lng / 0.1;
    const cy = view.center.lat / 0.1;
    return list
      .sort((a, b) => Math.hypot(a.x + 0.5 - cx, a.y + 0.5 - cy) - Math.hypot(b.x + 0.5 - cx, b.y + 0.5 - cy))
      .map((c) => cellKey(c.x, c.y));
  }, [view]);

  useEffect(() => {
    if (!wanted) {
      queue.current = [];
      return;
    }
    const now = Date.now();
    queue.current = wanted.filter(
      (k) =>
        !loaded.current.has(k) &&
        !inflight.current.has(k) &&
        now - (failedAt.current.get(k) ?? 0) > RETRY_AFTER_MS,
    );

    const pump = () => {
      while (active.current < CONCURRENCY && queue.current.length > 0) {
        const key = queue.current.shift()!;
        active.current++;
        inflight.current.add(key);
        setLoading((n) => n + 1);
        fetch(`/api/infra?cell=${key}`)
          .then(async (res) => {
            const body = await res.json();
            if (!res.ok) throw new Error(body.error ?? `Fehler ${res.status}`);
            loaded.current.add(key);
            setCells((prev) => new Map(prev).set(key, body as InfraCell));
            setError(null);
          })
          .catch((e: unknown) => {
            failedAt.current.set(key, Date.now());
            setError(e instanceof Error ? e.message : "Laden fehlgeschlagen");
          })
          .finally(() => {
            active.current--;
            inflight.current.delete(key);
            setLoading((n) => n - 1);
            pump();
          });
      }
    };
    pump();
  }, [wanted]);

  const { assets, lines } = useMemo(() => {
    const a = new Map<string, Asset>();
    const l = new Map<string, PowerLine>();
    for (const cell of cells.values()) {
      for (const asset of cell.assets) a.set(asset.id, asset);
      for (const line of cell.lines) l.set(line.id, line);
    }
    return { assets: [...a.values()], lines: [...l.values()] };
  }, [cells]);

  return { assets, lines, loading, error, zoomedOut: wanted === null };
}
