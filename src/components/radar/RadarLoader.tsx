"use client";

import dynamic from "next/dynamic";

// mapbox-gl touches window on import, so the map only ever renders client-side.
const RadarApp = dynamic(() => import("./RadarApp"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 flex items-center justify-center" style={{ background: "var(--bg)" }}>
      <p className="text-xs font-bold tracking-widest uppercase" style={{ color: "var(--fg3)" }}>
        Radar startet …
      </p>
    </div>
  ),
});

export default function RadarLoader() {
  return <RadarApp />;
}
