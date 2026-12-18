import type { Metadata } from "next";
import RadarLoader from "@/components/radar/RadarLoader";

export const metadata: Metadata = {
  title: "Infra Radar — Was steht da?",
  description:
    "Solarparks, Windräder, Umspannwerke, Funkmasten, Rechenzentren und Ladestationen in deiner Stadt auf einer Karte und im Radar.",
  alternates: { canonical: "/radar" },
  // Prototype: keep it out of search results for now.
  robots: { index: false, follow: false },
};

export default function RadarPage() {
  return <RadarLoader />;
}
