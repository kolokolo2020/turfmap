"use client";

import { ExternalLink, X } from "lucide-react";
import { CATEGORIES } from "@/lib/infra/categories";
import { compassLabel, formatDistance } from "@/lib/infra/geo";
import type { Asset } from "@/lib/infra/types";

interface Props {
  asset: Asset;
  /** distance/bearing from the radar centre, when the radar is on */
  relative?: { distance: number; bearing: number };
  onClose: () => void;
}

export default function AssetPanel({ asset, relative, onClose }: Props) {
  const meta = CATEGORIES[asset.category];
  return (
    <aside
      className="absolute z-20 bottom-0 left-0 right-0 sm:bottom-auto sm:top-20 sm:left-auto sm:right-4 sm:w-80 rounded-t-2xl sm:rounded-2xl border p-5 max-h-[60dvh] overflow-y-auto"
      style={{ background: "var(--panel)", borderColor: "var(--border)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest"
            style={{ color: meta.color }}
          >
            <span className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
            {meta.label}
          </span>
          <h2 className="mt-1 text-lg font-semibold leading-tight">
            {asset.name ?? asset.operator ?? `${meta.label} ohne Namen`}
          </h2>
          {relative && (
            <p className="text-xs mt-0.5" style={{ color: "var(--fg2)" }}>
              {formatDistance(relative.distance)} Richtung {compassLabel(relative.bearing)}
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          aria-label="Schließen"
          className="p-1.5 rounded-full hover:bg-[var(--hover-surface)]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {asset.facts.length > 0 && (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {asset.facts.map((f) => (
            <div key={f.label} className="contents">
              <dt style={{ color: "var(--fg2)" }}>{f.label}</dt>
              <dd className="font-medium break-words">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--fg2)" }}>
        {meta.explainer}
      </p>

      <a
        href={asset.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1.5 text-xs hover:underline"
        style={{ color: "var(--fg2)" }}
      >
        Quelle: OpenStreetMap <ExternalLink className="w-3 h-3" />
      </a>
    </aside>
  );
}
