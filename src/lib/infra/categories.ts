import type { AssetCategory } from "./types";

export interface CategoryMeta {
  label: string;
  color: string;
  /** One or two sentences: what is this thing and what does it do? */
  explainer: string;
}

export const CATEGORIES: Record<AssetCategory, CategoryMeta> = {
  solar: {
    label: "Solar",
    color: "#facc15",
    explainer:
      "Eine Photovoltaik-Anlage wandelt Sonnenlicht direkt in Strom um. Wechselrichter machen daraus Wechselstrom fürs Netz.",
  },
  wind: {
    label: "Wind",
    color: "#38bdf8",
    explainer:
      "Eine Windenergieanlage treibt mit ihrem Rotor einen Generator an. Große Anlagen liefern mehrere Megawatt.",
  },
  storage: {
    label: "Speicher",
    color: "#a3e635",
    explainer:
      "Ein Batteriespeicher nimmt Strom auf, wenn zu viel da ist, und gibt ihn ab, wenn er gebraucht wird. Das stabilisiert das Netz.",
  },
  plant: {
    label: "Kraftwerk",
    color: "#f97316",
    explainer:
      "Ein Kraftwerk erzeugt Strom und oft auch Fernwärme, z. B. aus Gas, Biomasse, Müll oder Wasserkraft.",
  },
  substation: {
    label: "Umspannwerk",
    color: "#f43f5e",
    explainer:
      "Ein Umspannwerk verbindet Netze verschiedener Spannung. Transformatoren setzen z. B. 110 kV auf 10 kV für die Stadtverteilung herunter.",
  },
  telecom: {
    label: "Funkmast",
    color: "#c084fc",
    explainer:
      "Ein Funkmast trägt Antennen für Mobilfunk, Rundfunk oder Richtfunk und verbindet Geräte drahtlos mit dem Netz.",
  },
  data_center: {
    label: "Rechenzentrum",
    color: "#22d3ee",
    explainer:
      "Ein Rechenzentrum beherbergt tausende Server, die Websites, Apps und Cloud-Dienste betreiben. Es braucht viel Strom und Kühlung.",
  },
  charging: {
    label: "Ladestation",
    color: "#4ade80",
    explainer:
      "An einer Ladestation laden Elektroautos. Schnelllader liefern Gleichstrom mit 50–400 kW.",
  },
};

export const CATEGORY_ORDER: AssetCategory[] = [
  "solar",
  "wind",
  "storage",
  "plant",
  "substation",
  "telecom",
  "data_center",
  "charging",
];

/** Colour of a power line by its highest voltage. */
export function voltageColor(kv: number | undefined): string {
  if (kv === undefined) return "#94a3b8";
  if (kv >= 300) return "#ef4444";
  if (kv >= 200) return "#f97316";
  if (kv >= 100) return "#eab308";
  return "#a78bfa";
}
