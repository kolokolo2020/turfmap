import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import Zeichen from "@/components/hamburg/Zeichen";
import Vertonung from "@/components/hamburg/Vertonung";
import PegelDemo from "@/components/hamburg/PegelDemo";
import { CATEGORIES } from "@/lib/hamburg";
import type { Category } from "@/lib/hamburg";
import { PALETTE, contrast } from "@/lib/hamburg-design";
import type { ChartTheme, Palette } from "@/lib/hamburg-design";

export const metadata: Metadata = {
  title: "Seekarte: Designsystem der Militärorte Hamburg",
  robots: { index: false },
  alternates: { canonical: "/hamburg/design" },
};

const COLORS: [Exclude<keyof Palette, "category">, string, string][] = [
  ["land", "Land", "Grundfläche der Karte"],
  ["town", "Stadt", "Bebaute Flächen"],
  ["green", "Marsch", "Wald und Parks"],
  ["water", "Elbe", "Wasser und Pegelstand"],
  ["shallow", "Flachwasser", "Ufersaum, Hover"],
  ["paper", "Papier", "Tafeln und Listen"],
  ["ink", "Tusche", "Text und Linien"],
  ["inkSoft", "Tusche hell", "Nebentext"],
  ["magenta", "Magenta", "Auswahl, Fokus, Links"],
  ["staff", "Latte", "Nur die Pegellatte"],
];

function Swatches({ theme }: { theme: ChartTheme }) {
  const p = PALETTE[theme];
  const on = (bg: string) => [p.ink, p.paper].sort((a, b) => contrast(b, bg) - contrast(a, bg))[0];
  return (
    <div className="sk-swatches">
      {COLORS.map(([key, name, use]) => (
        <div key={key} style={{ background: p[key], color: on(p[key]) } as CSSProperties}>
          <b>{name}</b><span>{use}</span><span>{p[key]}</span>
        </div>
      ))}
    </div>
  );
}

export default function DesignPage() {
  return (
    <main className="sk-guide">
      <div>
        <header>
          <h1 className="sk-title">Seekarte</h1>
          <p>
            Das Designsystem der Militärorte Hamburg folgt der deutschen Seekarte: gelbes Land, blasses
            Wasser, Tusche für alles Feste und Magenta für das, was gerade wichtig ist.
          </p>
          <p><Link href="/hamburg" className="sk-link">Zur Karte</Link></p>
        </header>

        <section>
          <h2 className="sk-title">Farben</h2>
          <p>Tagkarte. Magenta markiert ausschließlich Auswahl, Tastaturfokus und Links.</p>
          <Swatches theme="light" />
          <p style={{ marginTop: 24 }}>Nachtkarte, gedimmt wie die Anzeige auf einer Schiffsbrücke.</p>
          <Swatches theme="dark" />
          <p style={{ marginTop: 24 }}>Alte Karte für die historischen Orte: vergilbtes Papier, braune Tusche und die Kurslinien einer Windrose.</p>
          <Swatches theme="light-alt" />
          <p style={{ marginTop: 24 }}>Alte Karte bei Nacht.</p>
          <Swatches theme="dark-alt" />
        </section>

        <section>
          <h2 className="sk-title">Zeichen</h2>
          <p>Jede Kategorie ist schon an der Form zu erkennen. Schauplätze tragen den Grundriss einer Sternschanze.</p>
          <ul className="sk-signs">
            {(Object.keys(CATEGORIES) as Category[]).map((c) => (
              <li key={c}><Zeichen category={c} size={48} />{CATEGORIES[c].label}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="sk-title">Ansichten</h2>
          <p>Orte ohne Foto bekommen eine Küstenansicht, wie sie am Rand alter Seekarten stand. Sie zeigt die Art des Ortes, nie den Ort selbst.</p>
          <ul className="sk-views">
            {(Object.keys(CATEGORIES) as Category[]).map((c) => (
              <li key={c}><div className="sk-photo"><Vertonung category={c} /></div>{CATEGORIES[c].one}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="sk-title">Schrift</h2>
          <div className="sk-type">
            <p className="sk-title" style={{ fontSize: 40 }}>U-Boot-Bunker Finkenwerder<small style={{ font: "400 13px var(--text)", letterSpacing: 0 }}>Besley 800 für Namen und Titel</small></p>
            <p className="sk-count" style={{ fontSize: 40, lineHeight: 1.2 }}>1943, 12,5 km<small style={{ font: "400 13px var(--text)" }}>Besley kursiv nur für Zahlen, wie Tiefenangaben</small></p>
            <p style={{ fontSize: 17 }}>Barlow trägt Fließtext, Knöpfe und Listen.<small>Barlow 400 bis 700</small></p>
          </div>
        </section>

        <section>
          <h2 className="sk-title">Pegel</h2>
          <p>Der Zeitregler ist eine Pegellatte. Das Wasser steigt bis zum gewählten Jahr, die Striche daneben zeigen, wann Orte entstanden sind.</p>
          <PegelDemo />
        </section>

        <section>
          <h2 className="sk-title">Bausteine</h2>
          <p>Flächen sind flach, mit Tuschelinie und fast eckigen Ecken. Rund sind nur Werkzeuge auf der Karte.</p>
          <div className="sk-actions" style={{ marginTop: 20 }}>
            <button className="sk-button">Route</button>
            <button className="sk-round" aria-label="Beispiel für ein Kartenwerkzeug"><Zeichen category="historisch" /></button>
            <button className="sk-link">Quelle öffnen</button>
          </div>
        </section>
      </div>
    </main>
  );
}
