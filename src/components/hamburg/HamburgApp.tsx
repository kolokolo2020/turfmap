"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { List, LocateFixed, Maximize, Moon, Search, Sun, X } from "lucide-react";
import { SITES } from "@/data/hamburg/sites";
import { useTheme } from "@/hooks/useTheme";
import { CATEGORIES, filterSites, findSite, nearest } from "@/lib/hamburg";
import type { Category, LatLng } from "@/lib/hamburg";
import HamburgMap from "./HamburgMap";
import Pegel from "./Pegel";
import SitePanel from "./SitePanel";
import Zeichen from "./Zeichen";

const THIS_YEAR = new Date().getFullYear();
const KEYS = Object.keys(CATEGORIES) as Category[];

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
  // What each legend row would show under the current year and search.
  const inTime = useMemo(() => filterSites(SITES, { category: "alle", year, query }), [year, query]);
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

  const legendRow = (key: Category | "alle", label: string, count: number) => (
    <button key={key} onClick={() => setCategory(key)} aria-pressed={category === key} aria-label={`${label}, ${count} Orte`}>
      {key !== "alle" && <Zeichen category={key} />}
      {label}
      <span className="sk-count">{count}</span>
    </button>
  );

  return (
    <>
      <HamburgMap
        sites={visible}
        selected={selected}
        position={position}
        theme={theme}
        resetKey={resetKey}
        onSelect={select}
      />

      <Pegel sites={SITES} year={year} maxYear={THIS_YEAR} onChange={setYear} />

      <header className="sk-head">
        <div className="sk-sheet sk-cartouche">
          <h1 className="sk-title">Militärorte in und um Hamburg</h1>
          <label className="sk-search">
            <Search size={18} aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setListOpen(true); setNotice(""); }}
              placeholder="Ort oder Stadt suchen"
              aria-label="Ort oder Stadt suchen"
            />
            {query && <button onClick={() => setQuery("")} aria-label="Suche leeren"><X size={18} /></button>}
          </label>
          <div role="group" aria-label="Kategorie" className="sk-legend">
            {legendRow("alle", "Alle", inTime.length)}
            {KEYS.map((k) => legendRow(k, CATEGORIES[k].label, inTime.filter((s) => s.category === k).length))}
          </div>
        </div>

        <div className="sk-tools">
          <button onClick={() => { setListOpen((o) => !o); setSelectedId(null); }} aria-label="Liste anzeigen" title="Liste anzeigen" aria-expanded={listOpen} className="sk-round">
            <List size={18} />
          </button>
          <button onClick={locate} aria-label="Orte in meiner Nähe" title="Orte in meiner Nähe" className="sk-round">
            <LocateFixed size={18} />
          </button>
          <button onClick={() => { setSelectedId(null); setResetKey((k) => k + 1); }} aria-label="Ganze Karte zeigen" title="Ganze Karte zeigen" className="sk-round">
            <Maximize size={18} />
          </button>
          <button onClick={toggleTheme} aria-label={theme === "dark" ? "Tagkarte" : "Nachtkarte"} title={theme === "dark" ? "Tagkarte" : "Nachtkarte"} className="sk-round">
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        {notice && (
          <p role="status" className="sk-sheet sk-notice">
            <span>{notice}</span>
            <button onClick={() => setNotice("")} aria-label="Hinweis schließen"><X size={18} /></button>
          </p>
        )}

        {listOpen && (
          <section aria-label="Orte" className="sk-sheet sk-list">
            {rows.length === 0 ? (
              <div className="sk-list-head">
                <p>Keine Orte gefunden.</p>
                <button onClick={showAll} className="sk-link">Suche und Filter zurücksetzen</button>
              </div>
            ) : (
              <p className="sk-list-head sk-soft">
                {visible.length} {visible.length === 1 ? "Ort" : "Orte"}{position && ", nächster zuerst"}
              </p>
            )}
            <ul>
              {rows.map(({ site, km }) => (
                <li key={site.id}>
                  <button onClick={() => select(site.id)}>
                    <Zeichen category={site.category} />
                    <span><strong>{site.name}</strong><small>{site.place}</small></span>
                    {km !== null && <span className="sk-count">{formatKm(km)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </header>

      {selected && <SitePanel key={selected.id} site={selected} onClose={() => setSelectedId(null)} />}
    </>
  );
}
