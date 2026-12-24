"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { List, LocateFixed, Maximize, Moon, Search, Sun, X } from "lucide-react";
import { SITES } from "@/data/hamburg/sites";
import { useTheme } from "@/hooks/useTheme";
import { CATEGORIES, MIN_YEAR, filterSites, findSite, nearest } from "@/lib/hamburg";
import type { Category, LatLng } from "@/lib/hamburg";
import HamburgMap from "./HamburgMap";
import SitePanel from "./SitePanel";

const THIS_YEAR = new Date().getFullYear();
const chip = { background: "var(--panel-glass)", border: "1px solid var(--chip-border)", backdropFilter: "blur(10px)" };
const roundButton = "shrink-0 w-10 h-10 rounded-full flex items-center justify-center";

function formatKm(km: number) {
  return `${km.toLocaleString("de-DE", { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

export default function HamburgApp() {
  const { theme, toggleTheme } = useTheme();
  const [category, setCategory] = useState<Category | "alle">("alle");
  const [year, setYear] = useState(THIS_YEAR);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(() => new URLSearchParams(window.location.search).get("ort"));
  const [listOpen, setListOpen] = useState(false);
  const [position, setPosition] = useState<LatLng | null>(null);
  const [notice, setNotice] = useState("");
  const [resetKey, setResetKey] = useState(0);

  const visible = useMemo(() => filterSites(SITES, { category, year, query }), [category, year, query]);
  // Looked up in the visible set, so filtering a site out also closes its panel.
  const selected = findSite(visible, selectedId);
  const shownId = selected?.id ?? null;

  const rows = useMemo(
    () =>
      position
        ? nearest(visible, position, visible.length)
        : visible
            .map((site) => ({ site, km: null }))
            .sort((a, b) => a.site.name.localeCompare(b.site.name, "de")),
    [visible, position]
  );

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setListOpen(false);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (shownId) url.searchParams.set("ort", shownId);
    else url.searchParams.delete("ort");
    window.history.replaceState(window.history.state, "", url);
  }, [shownId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSelectedId(null);
      setListOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const locate = () => {
    if (!navigator.geolocation) return setNotice("Dein Browser unterstützt keine Standortsuche.");
    setNotice("Standort wird gesucht …");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPosition({ lat: p.coords.latitude, lng: p.coords.longitude });
        setNotice("");
        setSelectedId(null);
        setListOpen(true);
      },
      (err) =>
        setNotice(
          err.code === err.PERMISSION_DENIED
            ? "Standort nicht freigegeben. Du kannst das in den Browser-Einstellungen ändern."
            : "Standort konnte nicht bestimmt werden. Bitte noch einmal versuchen."
        ),
      { timeout: 10000, maximumAge: 60000 }
    );
  };

  const showAll = () => {
    setCategory("alle");
    setYear(THIS_YEAR);
    setQuery("");
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <HamburgMap
        sites={visible}
        selected={selected}
        position={position}
        theme={theme}
        resetKey={resetKey}
        onSelect={select}
      />

      <header className="absolute z-20 top-0 left-0 right-0 md:right-auto md:w-[430px] p-3 md:p-4 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <label className="flex-1 min-w-0 h-10 flex items-center gap-2 px-3.5 rounded-full" style={chip}>
            <Search className="w-4 h-4 shrink-0" style={{ color: "var(--fg2)" }} aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setListOpen(true); setNotice(""); }}
              placeholder="Ort oder Stadt suchen"
              aria-label="Ort oder Stadt suchen"
              className="w-full bg-transparent outline-none text-base md:text-sm placeholder:text-[var(--fg2)]"
            />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Suche leeren"><X className="w-4 h-4" /></button>
            )}
          </label>
          <button onClick={() => { setListOpen((o) => !o); setSelectedId(null); }} aria-label="Liste anzeigen" aria-expanded={listOpen} className={roundButton} style={chip}>
            <List className="w-4 h-4" />
          </button>
          <button onClick={toggleTheme} aria-label={theme === "dark" ? "Helles Design" : "Dunkles Design"} className={roundButton} style={chip}>
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div role="group" aria-label="Kategorie" className="flex flex-nowrap md:flex-wrap gap-1.5 overflow-x-auto -mx-3 px-3 md:mx-0 md:px-0">
          {(["alle", ...Object.keys(CATEGORIES)] as (Category | "alle")[]).map((key) => {
            const on = category === key;
            return (
              <button
                key={key}
                onClick={() => setCategory(key)}
                aria-pressed={on}
                className="shrink-0 h-8 px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold"
                style={on ? { background: "var(--fg)", color: "var(--bg)", border: "1px solid var(--fg)" } : chip}
              >
                {key !== "alle" && <span className="w-2 h-2 rounded-full" style={{ background: CATEGORIES[key].color }} />}
                {key === "alle" ? "Alle" : CATEGORIES[key].label}
              </button>
            );
          })}
        </div>

        {notice && (
          <p role="status" className="px-3.5 py-2.5 rounded-lg text-sm flex items-start gap-2" style={{ background: "var(--panel)", border: "1px solid var(--border)" }}>
            <span className="flex-1">{notice}</span>
            <button onClick={() => setNotice("")} aria-label="Hinweis schließen"><X className="w-4 h-4" /></button>
          </p>
        )}

        {listOpen && (
          <section aria-label="Orte" className="rounded-xl overflow-y-auto max-h-[52dvh]" style={{ background: "var(--panel)", border: "1px solid var(--border)" }}>
            <p className="px-4 pt-3 pb-1 text-xs" style={{ color: "var(--fg2)" }}>
              {visible.length} {visible.length === 1 ? "Ort" : "Orte"}{position && ", nächster zuerst"}
            </p>
            {rows.length === 0 && (
              <div className="px-4 pb-4 pt-1 text-sm">
                <p>Keine Orte gefunden.</p>
                <button onClick={showAll} className="mt-2 underline font-semibold">Suche und Filter zurücksetzen</button>
              </div>
            )}
            <ul>
              {rows.map(({ site, km }) => (
                <li key={site.id}>
                  <button onClick={() => select(site.id)} className="hover-surface w-full px-4 py-2.5 flex items-center gap-3 text-left">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: CATEGORIES[site.category].color }} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold truncate">{site.name}</span>
                      <span className="block text-xs truncate" style={{ color: "var(--fg2)" }}>{site.place}</span>
                    </span>
                    {km !== null && <span className="text-xs tabular-nums" style={{ color: "var(--fg2)" }}>{formatKm(km)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </header>

      <div className="absolute z-20 bottom-24 md:bottom-6 right-3 md:right-4 flex flex-col gap-2">
        <button onClick={locate} aria-label="Orte in meiner Nähe" title="Orte in meiner Nähe" className={roundButton} style={chip}>
          <LocateFixed className="w-4 h-4" />
        </button>
        <button onClick={() => { setSelectedId(null); setResetKey((k) => k + 1); }} aria-label="Ganze Karte zeigen" title="Ganze Karte zeigen" className={roundButton} style={chip}>
          <Maximize className="w-4 h-4" />
        </button>
      </div>

      <div className="absolute z-20 bottom-5 left-14 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-96 px-4 py-2.5 rounded-xl" style={chip}>
        <label className="flex flex-col gap-2 text-xs font-semibold">
          <span className="flex justify-between">
            <span>Entstanden bis</span>
            <span className="tabular-nums">{year === THIS_YEAR ? "heute" : year}</span>
          </span>
          <input
            type="range"
            min={MIN_YEAR}
            max={THIS_YEAR}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-valuetext={year === THIS_YEAR ? "heute" : String(year)}
            className="hh-range w-full"
          />
        </label>
      </div>

      {selected && <SitePanel key={selected.id} site={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
