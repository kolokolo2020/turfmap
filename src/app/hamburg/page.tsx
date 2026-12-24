import type { Metadata } from "next";
import HamburgLoader from "@/components/hamburg/HamburgLoader";

const title = "Militärorte Hamburg: Bunker, Museen und Gedenkorte auf der Karte";
const description =
  "Entdecke Bunker, Museen, historische Festungen, Gedenkorte und öffentlich bekannte Bundeswehr-Standorte in und um Hamburg.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/hamburg" },
  openGraph: { title, description, url: "/hamburg", type: "website", locale: "de_DE" },
  twitter: { card: "summary", title, description },
};

export default function HamburgPage() {
  return (
    <main className="w-full h-full">
      <HamburgLoader />
    </main>
  );
}
