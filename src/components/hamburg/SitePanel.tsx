"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Bookmark, Check, Navigation, PersonStanding, Share2, X } from "lucide-react";
import { useMarks } from "@/hooks/useMarks";
import { CATEGORIES, VISIT_LABELS, toggleSaved, toggleVisited } from "@/lib/hamburg";
import type { Site } from "@/lib/hamburg";
import Vertonung from "./Vertonung";
import Zeichen from "./Zeichen";

interface Props {
  site: Site;
  stop?: { number: number; total: number; onGo: (number: number) => void }; // set while a tour is open
  onClose: () => void;
}

export default function SitePanel({ site, stop, onClose }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const { marks, update } = useMarks();
  const photo = imgFailed ? undefined : site.image;
  const active = site.category === "bundeswehr";
  const coords = `${site.lat},${site.lng}`;

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Link kopieren:", window.location.href);
    }
  };

  return (
    <aside aria-label={site.name} className="sk-sheet sk-site">
      <button onClick={onClose} aria-label="Schließen" className="sk-round">
        <X size={18} />
      </button>

      <div className="sk-photo">
        {photo ? (
          <Image src={photo.src} alt={site.name} fill unoptimized sizes="372px" className="object-cover" onError={() => setImgFailed(true)} />
        ) : (
          <Vertonung category={site.category} />
        )}
      </div>

      <div className="sk-body">
        <div>
          <p className="sk-kind"><Zeichen category={site.category} />{CATEGORIES[site.category].one}</p>
          <h2 className="sk-title">{site.name}</h2>
        </div>

        {stop && (
          <div className="sk-stop">
            <button className="sk-round" aria-label="Vorige Station" disabled={stop.number === 1} onClick={() => stop.onGo(stop.number - 1)}><ArrowLeft size={18} /></button>
            <span>Station {stop.number} von {stop.total}</span>
            <button className="sk-round" aria-label="Nächste Station" disabled={stop.number === stop.total} onClick={() => stop.onGo(stop.number + 1)}><ArrowRight size={18} /></button>
          </div>
        )}

        <p>{site.summary}</p>

        <dl className="sk-facts">
          <dt>Ort</dt><dd>{site.place}{active && " (Lage ungefähr)"}</dd>
          <dt>Zeit</dt><dd>{site.era}</dd>
          <dt>Heute</dt><dd>{site.today}</dd>
          <dt>Zugang</dt><dd>{VISIT_LABELS[site.visit]}</dd>
        </dl>

        <div className="sk-actions">
          {!active && (
            <>
              <button className="sk-button" aria-pressed={site.id in marks} onClick={() => update((m) => toggleSaved(m, site.id))}>
                <Bookmark size={16} />{site.id in marks ? "Gemerkt" : "Merken"}
              </button>
              <button className="sk-button" aria-pressed={!!marks[site.id]} onClick={() => update((m) => toggleVisited(m, site.id))}>
                <Check size={16} />Besucht
              </button>
              <a className="sk-button" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${coords}`}>
                <Navigation size={16} />Route
              </a>
              <a className="sk-button" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${coords}`}>
                <PersonStanding size={16} />Street View
              </a>
            </>
          )}
          <button className="sk-button" onClick={share}>
            {copied ? <Check size={16} /> : <Share2 size={16} />}
            {copied ? "Kopiert" : "Link kopieren"}
          </button>
        </div>

        <p className="sk-credit">
          <a className="sk-link" href={site.source} target="_blank" rel="noopener noreferrer">Quelle öffnen</a>
          <br />
          {photo ? (
            <a className="sk-link" href={photo.page} target="_blank" rel="noopener noreferrer">Foto: {photo.credit}</a>
          ) : (
            <span className="sk-soft">Zeichnung: Beispielbild, zeigt nicht diesen Ort</span>
          )}
        </p>
      </div>
    </aside>
  );
}
