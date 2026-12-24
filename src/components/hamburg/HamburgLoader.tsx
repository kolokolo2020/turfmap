"use client";

import dynamic from "next/dynamic";

// Client-only: the map needs WebGL, and the initial site comes from the URL.
const HamburgApp = dynamic(() => import("./HamburgApp"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center" style={{ background: "var(--bg)" }}>
      <p className="label" style={{ color: "var(--fg2)" }}>Karte wird geladen</p>
    </div>
  ),
});

export default function HamburgLoader() {
  return <HamburgApp />;
}
