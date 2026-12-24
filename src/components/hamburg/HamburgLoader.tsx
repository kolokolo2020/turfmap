"use client";

import dynamic from "next/dynamic";

// Client-only: the map needs WebGL, and the initial site comes from the URL.
const HamburgApp = dynamic(() => import("./HamburgApp"), {
  ssr: false,
  loading: () => (
    <p className="sk-empty">Karte wird geladen</p>
  ),
});

export default function HamburgLoader() {
  return <HamburgApp />;
}
