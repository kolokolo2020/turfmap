"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Bookmark, Check, List, LocateFixed, Maximize, Moon, Navigation, Search, Sun, X } from "lucide-react";
import { SITES } from "@/data/hamburg/sites";
import { TOURS } from "@/data/hamburg/tours";
import { useMarks } from "@/hooks/useMarks";
import { useTheme } from "@/hooks/useTheme";
import { CATEGORIES, SECTIONS, directionsUrl, filterSites, findSite, nearest, sectionOf, tourEstimate } from "@/lib/hamburg";
import type { Category, LatLng, Section, Site, Tour } from "@/lib/hamburg";
import HamburgMap from "./HamburgMap";
import Pegel from "./Pegel";
import SitePanel from "./SitePanel";
import Zeichen from "./Zeichen";

const THIS_YEAR = new Date().getFullYear();
const KEYS = Object.keys(CATEGORIES) as Category[];
const SECTION_KEYS = Object.keys(SECTIONS) as Section[];
const linked = (key: "ort" | "tour") => new URLSearchParams(window.location.search).get(key);
type View = Section | "touren";
const findTour = (id: string | null) => TOURS.find((t) => t.id === id) ?? null;
const stopsOf = (tour: Tour) => tour.stops.flatMap((id) => findSite(SITES, id) ?? []);
const TOUR_SITES = SITES.filter((s) => TOURS.some((t) => t.stops.includes(s.id)));

function tourLength(tour: Tour) {
  const { km, hours } = tourEstimate(stopsOf(tour), tour.mode);
  const time = hours === 1 ? "1 Stunde" : `${hours.toLocaleString("de-DE")} Stunden`;
  return `${tour.mode === "walking" ? "Zu Fuß" : "Mit dem Auto"}, rund ${km} km, etwa ${time} ${tour.mode === "walking" ? "Gehzeit" : "Fahrzeit"}`;
}

function formatKm(km: number) {
  return `${km.toLocaleString("de-DE", { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

export default function HamburgApp() {
  const { theme, toggleTheme } = useTheme();
  // A shared link opens the section its place belongs to.
  const [view, setView] = useState<View>(() => {
    if (findTour(linked("tour"))) return "touren";
    const site = findSite(SITES, linked("ort"));
    return site ? sectionOf(site) : "heute";
  });
  const [tourId, setTourId] = useState(() => findTour(linked("tour"))?.id ?? null);
  const [category, setCategory] = useState<Category | "alle">("alle");
  const [year, setYear] = useState(THIS_YEAR);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(() => linked("ort"));
  const [open, setOpen] = useState<"orte" | "merkliste" | null>(null);
  const { marks } = useMarks();
  const [position, setPosition] = useState<LatLng | null>(null);
  const [notice, setNotice] = useState("");
  const [resetKey, setResetKey] = useState(0);

  const touring = view === "touren";
  const tour = touring ? findTour(tourId) : null;
  const stops = useMemo(() => (tour ? stopsOf(tour) : null), [tour]);
  const sites = useMemo(() => (touring ? TOUR_SITES : SITES.filter((s) => sectionOf(s) === view)), [touring, view]);
  const visible = useMemo(() => stops ?? filterSites(sites, { category, year, query }), [stops, sites, category, year, query]);
  // What each legend row would show under the current year and search.
  const inTime = useMemo(() => filterSites(sites, { category: "alle", year, query }), [sites, year, query]);
  const other: Section = view === "heute" ? "historisch" : "heute";
  const elsewhere = useMemo(
    () => (query.trim() ? filterSites(SITES, { category: "alle", year: THIS_YEAR, query }).filter((s) => sectionOf(s) === other).length : 0),
    [query, other]
  );
  // Looked up in the visible set, so filtering a site out also closes its panel.
  const selected = findSite(visible, selectedId);
  const shownId = selected?.id ?? null;
  const shownTour = tour?.id ?? null;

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
    if (id) setOpen(null);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (shownId) url.searchParams.set("ort", shownId);
    else url.searchParams.delete("ort");
    if (shownTour) url.searchParams.set("tour", shownTour);
    else url.searchParams.delete("tour");
    window.history.replaceState(window.history.state, "", url);
  }, [shownId, shownTour]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setSelectedId(null);
      setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openView = (next: View) => {
    setView(next);
    setTourId(null);
    setSelectedId(null);
    setResetKey((k) => k + 1);
    setCategory("alle");
    setYear(THIS_YEAR);
    if (next !== "touren") return;
    setQuery("");
    setOpen(null);
  };

  // From the saved list: show the place in its own section, whatever is open.
  const goTo = (site: Site) => {
    setView(sectionOf(site));
    setTourId(null);
    setCategory("alle");
    setYear(THIS_YEAR);
    setQuery("");
    select(site.id);
  };
  const saved = SITES.filter((s) => s.id in marks).sort((a, b) => a.name.localeCompare(b.name, "de"));

  const openTour = (id: string | null) => {
    setTourId(id);
    setSelectedId(null);
    if (!id) setResetKey((k) => k + 1);
  };

  const locate = () => {
    if (touring) openView("heute");
    if (!navigator.geolocation) return setNotice("Dein Browser unterstützt keine Standortsuche.");
    setNotice("Standort wird gesucht …");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPosition({ lat: p.coords.latitude, lng: p.coords.longitude });
        setNotice("");
        setSelectedId(null);
        setOpen("orte");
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
    <button key={key} onClick={() => setCategory(category === key ? "alle" : key)} aria-pressed={category === key} aria-label={`${label}, ${count} Orte`} data-all={key === "alle" || undefined}>
      {key !== "alle" && <Zeichen category={key} />}
      {label}
      <span className="sk-count">{count}</span>
    </button>
  );

  const chart = view === "historisch" ? "alt" : "neu";

  return (
    <div className="sk-app" data-chart={chart} data-view={view}>
      <HamburgMap
        sites={visible}
        tour={stops}
        selected={selected}
        position={position}
        theme={chart === "alt" ? `${theme}-alt` : theme}
        resetKey={resetKey}
        onSelect={select}
      />

      {!touring && <Pegel sites={sites} year={year} maxYear={THIS_YEAR} onChange={setYear} />}

      <header className="sk-head">
        <div className="sk-sheet sk-cartouche">
          <h1 className="sk-title">Militärorte in und um Hamburg</h1>
          <label className="sk-search" data-filled={query !== ""}>
            <Search size={18} aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => { if (touring) openView("heute"); setQuery(e.target.value); setOpen("orte"); setNotice(""); }}
              placeholder="Ort oder Stadt suchen"
              aria-label="Ort oder Stadt suchen"
            />
            {query && <button onClick={() => setQuery("")} aria-label="Suche leeren"><X size={18} /></button>}
          </label>
          <div role="group" aria-label="Abschnitt" className="sk-sections">
            {SECTION_KEYS.map((k) => (
              <button key={k} onClick={() => openView(k)} aria-pressed={view === k}>{SECTIONS[k]}</button>
            ))}
            <button onClick={() => openView("touren")} aria-pressed={touring}>Touren</button>
          </div>
          {!touring && <div role="group" aria-label="Kategorie" className="sk-legend">
            {legendRow("alle", "Alle", inTime.length)}
            {KEYS.filter((k) => sites.some((s) => s.category === k)).map((k) => legendRow(k, CATEGORIES[k].label, inTime.filter((s) => s.category === k).length))}
          </div>}
        </div>

        <div className="sk-tools">
          {!touring && (
            <button onClick={() => { setOpen((o) => (o === "orte" ? null : "orte")); setSelectedId(null); }} aria-label="Liste anzeigen" title="Liste anzeigen" aria-expanded={open === "orte"} className="sk-round">
              <List size={18} />
            </button>
          )}
          <button onClick={() => { setOpen((o) => (o === "merkliste" ? null : "merkliste")); setSelectedId(null); }} aria-label="Merkliste" title="Merkliste" aria-expanded={open === "merkliste"} className="sk-round">
            <Bookmark size={18} />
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

        {open === "merkliste" && (
          <section aria-label="Merkliste" className="sk-sheet sk-list">
            <div className="sk-list-head">
              <h2 className="sk-title">Merkliste</h2>
              <p className="sk-soft">
                {saved.length === 0
                  ? "Noch leer. Öffne einen Ort und tippe auf „Merken“."
                  : `${saved.filter((s) => marks[s.id]).length} von ${saved.length} besucht. Nur in diesem Browser gespeichert.`}
              </p>
            </div>
            <ul>
              {saved.map((s) => (
                <li key={s.id}>
                  <button onClick={() => goTo(s)}>
                    <Zeichen category={s.category} />
                    <span><strong>{s.name}</strong><small>{s.place}</small></span>
                    {marks[s.id] && <Check size={18} className="sk-done" role="img" aria-label="Besucht" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {touring && open !== "merkliste" && (
          <section aria-label="Touren" className="sk-sheet sk-list sk-tour">
            {tour && stops ? (
              <>
                <div className="sk-tour-head">
                  <button onClick={() => openTour(null)} className="sk-link"><ArrowLeft size={16} />Alle Touren</button>
                  <h2 className="sk-title">{tour.name}</h2>
                  <p className="sk-soft">{tourLength(tour)} (geschätzt)</p>
                  <p>{tour.intro}</p>
                  <a className="sk-button" href={directionsUrl(stops, tour.mode)} target="_blank" rel="noopener noreferrer">
                    <Navigation size={16} />Route in Google Maps
                  </a>
                </div>
                <ol>
                  {stops.map((s, i) => (
                    <li key={s.id}>
                      <button onClick={() => select(s.id)} aria-current={s.id === shownId || undefined}>
                        <span className="sk-number">{i + 1}</span>
                        <span><strong>{s.name}</strong><small>{s.place}</small></span>
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <ul>
                {TOURS.map((t) => (
                  <li key={t.id}>
                    <button onClick={() => openTour(t.id)}>
                      <span><strong>{t.name}</strong><small>{t.stops.length} Stationen. {tourLength(t)}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {open === "orte" && !touring && (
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
            {elsewhere > 0 && (
              <p className="sk-list-head">
                <button onClick={() => openView(other)} className="sk-link">
                  {elsewhere} {elsewhere === 1 ? "Treffer" : "weitere Treffer"} unter „{SECTIONS[other]}“
                </button>
              </p>
            )}
            <ul>
              {rows.map(({ site, km }) => (
                <li key={site.id}>
                  <button onClick={() => select(site.id)}>
                    <Zeichen category={site.category} />
                    <span><strong>{site.name}</strong><small>{site.place}</small></span>
                    {marks[site.id] && <Check size={18} className="sk-done" role="img" aria-label="Besucht" />}
                    {km !== null && <span className="sk-count">{formatKm(km)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </header>

      {selected && (
        <SitePanel
          key={selected.id}
          site={selected}
          stop={stops ? { number: stops.indexOf(selected) + 1, total: stops.length, onGo: (n) => select(stops[n - 1].id) } : undefined}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
