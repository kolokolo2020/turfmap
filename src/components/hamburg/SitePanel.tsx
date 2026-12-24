"use client";

import { useState } from "react";
import Image from "next/image";
import { Calendar, Check, DoorOpen, ExternalLink, MapPin, Navigation, PersonStanding, Share2, X } from "lucide-react";
import { CATEGORIES, VISIT_LABELS } from "@/lib/hamburg";
import type { Site } from "@/lib/hamburg";

export default function SitePanel({ site, onClose }: { site: Site; onClose: () => void }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const { label, color } = CATEGORIES[site.category];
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

  const button = "hover-surface flex items-center gap-2 px-3 py-2 rounded-md text-xs font-semibold transition-colors";
  const buttonStyle = { border: "1px solid var(--chip-border)", color: "var(--fg)" };

  return (
    <aside
      aria-label={site.name}
      className="panel-enter absolute z-40 inset-x-0 bottom-0 max-h-[58dvh] rounded-t-xl md:inset-x-auto md:right-4 md:top-4 md:bottom-4 md:max-h-none md:w-[380px] md:rounded-xl overflow-y-auto"
      style={{ background: "var(--panel)", border: "1px solid var(--border)" }}
    >
      <button
        onClick={onClose}
        aria-label="Schließen"
        className="sticky top-3 float-right mr-3 z-10 w-9 h-9 rounded-full flex items-center justify-center"
        style={{ background: "rgba(10,10,10,0.75)", color: "#fff" }}
      >
        <X className="w-4 h-4" />
      </button>

      {site.image && !imgFailed && (
        <figure className="-mt-9">
          <div className="relative w-full h-44 md:h-52">
            <Image
              src={site.image.src}
              alt={site.name}
              fill
              unoptimized
              sizes="380px"
              className="object-cover"
              onError={() => setImgFailed(true)}
            />
          </div>
          <figcaption className="px-5 pt-1.5 text-[10px]" style={{ color: "var(--fg2)" }}>
            <a href={site.image.credit} target="_blank" rel="noopener noreferrer" className="underline">
              Foto: Urheber und Lizenz auf Wikimedia
            </a>
          </figcaption>
        </figure>
      )}

      <div className="p-5 flex flex-col gap-4">
        <div className="pr-10">
          <p className="flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--fg2)" }}>
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
            {label}
          </p>
          <h2 className="mt-1 text-2xl font-black leading-tight tracking-tight text-balance">{site.name}</h2>
        </div>

        <ul className="flex flex-col gap-1.5 text-sm" style={{ color: "var(--fg2)" }}>
          <li className="flex items-center gap-2"><MapPin className="w-4 h-4 shrink-0" />{site.place}{active && " (Lage ungefähr)"}</li>
          <li className="flex items-center gap-2"><Calendar className="w-4 h-4 shrink-0" />{site.era}</li>
          <li className="flex items-center gap-2"><DoorOpen className="w-4 h-4 shrink-0" />{VISIT_LABELS[site.visit]}</li>
        </ul>

        <p className="text-sm leading-relaxed">{site.summary}</p>
        <div className="text-sm leading-relaxed">
          <h3 className="font-bold">Heute</h3>
          <p>{site.today}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!active && (
            <>
              <a className={button} style={buttonStyle} target="_blank" rel="noopener noreferrer"
                href={`https://www.google.com/maps/dir/?api=1&destination=${coords}`}>
                <Navigation className="w-3.5 h-3.5" />Route
              </a>
              <a className={button} style={buttonStyle} target="_blank" rel="noopener noreferrer"
                href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${coords}`}>
                <PersonStanding className="w-3.5 h-3.5" />Street View
              </a>
            </>
          )}
          <button className={button} style={buttonStyle} onClick={share}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            {copied ? "Kopiert" : "Link kopieren"}
          </button>
          <a className={button} style={buttonStyle} target="_blank" rel="noopener noreferrer" href={site.source}>
            <ExternalLink className="w-3.5 h-3.5" />Quelle
          </a>
        </div>
      </div>
    </aside>
  );
}
