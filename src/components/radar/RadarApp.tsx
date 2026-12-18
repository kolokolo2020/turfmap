"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  ArrowLeft,
  Compass,
  LoaderCircle,
  Moon,
  Radar,
  Sun,
  TriangleAlert,
  ZoomIn,
} from "lucide-react";
import { useTheme, type Theme } from "@/hooks/useTheme";
import { CATEGORIES, CATEGORY_ORDER, voltageColor } from "@/lib/infra/categories";
import { circleRing, compassLabel, destination, formatDistance, sector } from "@/lib/infra/geo";
import { nearby, pointedAsset } from "@/lib/infra/radar";
import type { AssetCategory } from "@/lib/infra/types";
import { useInfraData, type MapView } from "./useInfraData";
import { useCompass } from "./useCompass";
import AssetPanel from "./AssetPanel";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
const STYLES: Record<Theme, string> = {
  dark: "mapbox://styles/mapbox/dark-v11",
  light: "mapbox://styles/mapbox/light-v11",
};
const START = { center: [13.405, 52.52] as [number, number], zoom: 13 }; // Berlin-Mitte

const RADAR_RADIUS = 2000;
const RINGS = [500, 1000, 2000];
const POINT_HALF_ANGLE = 15;
const SWEEP = "#4ade80";

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

type RadarCenter = { lat: number; lng: number; source: "gps" | "map" };

function readView(map: mapboxgl.Map): MapView {
  const b = map.getBounds()!;
  const c = map.getCenter();
  return {
    bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
    zoom: map.getZoom(),
    center: { lat: c.lat, lng: c.lng },
  };
}

function setData(map: mapboxgl.Map | null, id: string, data: GeoJSON.FeatureCollection) {
  (map?.getSource(id) as mapboxgl.GeoJSONSource | undefined)?.setData(data);
}

/** Sources and layers are wiped by setStyle(), so this runs on every style load. */
function addLayers(map: mapboxgl.Map, theme: Theme) {
  const stroke = theme === "dark" ? "#0a0a0a" : "#ffffff";
  for (const id of ["infra-lines", "infra-assets", "radar-rings", "radar-cone"]) {
    if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: EMPTY });
  }
  map.addLayer({
    id: "radar-cone",
    type: "fill",
    source: "radar-cone",
    paint: { "fill-color": SWEEP, "fill-opacity": 0.15 },
  });
  map.addLayer({
    id: "radar-rings",
    type: "line",
    source: "radar-rings",
    paint: { "line-color": SWEEP, "line-opacity": 0.6, "line-width": 1, "line-dasharray": [2, 2] },
  });
  map.addLayer({
    id: "infra-lines",
    type: "line",
    source: "infra-lines",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": ["get", "color"],
      "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1, 15, 3],
      "line-opacity": 0.8,
    },
  });
  map.addLayer({
    id: "infra-selected",
    type: "circle",
    source: "infra-assets",
    filter: ["==", ["get", "id"], ""],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 9, 17, 18],
      "circle-color": "transparent",
      "circle-stroke-color": theme === "dark" ? "#ffffff" : "#17150f",
      "circle-stroke-width": 2.5,
    },
  });
  map.addLayer({
    id: "infra-assets",
    type: "circle",
    source: "infra-assets",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 3, 14, 6, 17, 10],
      "circle-color": ["get", "color"],
      "circle-stroke-color": stroke,
      "circle-stroke-width": 1.5,
    },
  });
  map.addLayer({
    id: "infra-labels",
    type: "symbol",
    source: "infra-assets",
    minzoom: 15,
    layout: {
      "text-field": ["coalesce", ["get", "name"], ""],
      "text-size": 11,
      "text-offset": [0, 1.2],
      "text-anchor": "top",
      "text-optional": true,
    },
    paint: {
      "text-color": theme === "dark" ? "#f0ede8" : "#17150f",
      "text-halo-color": stroke,
      "text-halo-width": 1.5,
    },
  });
}

export default function RadarApp() {
  const { theme, toggleTheme } = useTheme();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const styleRef = useRef<Theme | null>(null);

  const [styleVersion, setStyleVersion] = useState(0);
  const [view, setView] = useState<MapView | null>(null);
  const [active, setActive] = useState<Set<AssetCategory>>(() => new Set(CATEGORY_ORDER));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [radar, setRadar] = useState<RadarCenter | null>(null);
  const [screen, setScreen] = useState<{ x: number; y: number; r: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const compass = useCompass();
  const data = useInfraData(view);

  // ---------- map setup ----------
  useEffect(() => {
    if (!container.current || mapRef.current) return;
    mapboxgl.accessToken = TOKEN;
    const initial: Theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    styleRef.current = initial;
    const map = new mapboxgl.Map({
      container: container.current,
      style: STYLES[initial],
      center: START.center,
      zoom: START.zoom,
      attributionControl: false,
    });
    map.addControl(
      new mapboxgl.AttributionControl({
        compact: true,
        customAttribution: "Anlagen: © OpenStreetMap-Mitwirkende (ODbL)",
      }),
    );
    mapRef.current = map;

    map.on("style.load", () => {
      addLayers(map, styleRef.current ?? "dark");
      setStyleVersion((v) => v + 1);
    });
    map.on("load", () => setView(readView(map)));
    map.on("moveend", () => setView(readView(map)));
    map.on("click", "infra-assets", (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === "string") setSelectedId(id);
    });
    map.on("mouseenter", "infra-assets", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "infra-assets", () => (map.getCanvas().style.cursor = ""));

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleRef.current === theme) return;
    styleRef.current = theme;
    map.setStyle(STYLES[theme]);
  }, [theme]);

  // ---------- data → map ----------
  const assetsFC = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: data.assets.map((a) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [a.lng, a.lat] },
        properties: { id: a.id, category: a.category, color: CATEGORIES[a.category].color, name: a.name },
      })),
    }),
    [data.assets],
  );
  const linesFC = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: data.lines.map((l) => ({
        type: "Feature",
        geometry: { type: "LineString", coordinates: l.coords },
        properties: { id: l.id, color: voltageColor(l.voltageKv) },
      })),
    }),
    [data.lines],
  );

  useEffect(() => setData(mapRef.current, "infra-assets", assetsFC), [assetsFC, styleVersion]);
  useEffect(() => setData(mapRef.current, "infra-lines", linesFC), [linesFC, styleVersion]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("infra-assets")) return;
    const filter: mapboxgl.FilterSpecification = ["in", ["get", "category"], ["literal", [...active]]];
    map.setFilter("infra-assets", filter);
    map.setFilter("infra-labels", filter);
    map.setLayoutProperty("infra-lines", "visibility", active.has("substation") ? "visible" : "none");
  }, [active, styleVersion]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("infra-selected")) return;
    map.setFilter("infra-selected", ["==", ["get", "id"], selectedId ?? ""]);
  }, [selectedId, styleVersion]);

  // ---------- radar ----------
  const startRadar = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const fallbackToMapCenter = (why: string) => {
      const c = map.getCenter();
      setRadar({ lat: c.lat, lng: c.lng, source: "map" });
      setNotice(`${why} – Radar scannt die Kartenmitte.`);
      map.easeTo({ zoom: 13 });
    };
    if (!("geolocation" in navigator)) return fallbackToMapCenter("Kein GPS verfügbar");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRadar({ lat: pos.coords.latitude, lng: pos.coords.longitude, source: "gps" });
        setNotice(null);
        map.flyTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 13 });
      },
      () => fallbackToMapCenter("Standort nicht freigegeben"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }, []);

  const stopRadar = useCallback(() => {
    setRadar(null);
    setNotice(null);
    compass.disable();
  }, [compass]);

  // Follow the user while walking.
  const followGps = radar?.source === "gps";
  useEffect(() => {
    if (!followGps) return;
    const id = navigator.geolocation.watchPosition(
      (pos) =>
        setRadar((r) =>
          r && r.source === "gps" ? { ...r, lat: pos.coords.latitude, lng: pos.coords.longitude } : r,
        ),
      undefined,
      { enableHighAccuracy: true },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [followGps]);

  useEffect(() => {
    if (!radar) return setData(mapRef.current, "radar-rings", EMPTY);
    setData(mapRef.current, "radar-rings", {
      type: "FeatureCollection",
      features: RINGS.map((r) => ({
        type: "Feature",
        geometry: { type: "LineString", coordinates: circleRing(radar.lat, radar.lng, r) },
        properties: {},
      })),
    });
  }, [radar, styleVersion]);

  useEffect(() => {
    if (!radar || compass.heading === null) return setData(mapRef.current, "radar-cone", EMPTY);
    setData(mapRef.current, "radar-cone", {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          geometry: {
            type: "Polygon",
            coordinates: [sector(radar.lat, radar.lng, RADAR_RADIUS, compass.heading, POINT_HALF_ANGLE)],
          },
          properties: {},
        },
      ],
    });
  }, [radar, compass.heading, styleVersion]);

  // Keep the animated sweep glued to the radar centre while the map moves.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !radar) {
      const frame = requestAnimationFrame(() => setScreen(null));
      return () => cancelAnimationFrame(frame);
    }
    const update = () => {
      const p = map.project([radar.lng, radar.lat]);
      const edge = map.project(destination(radar.lat, radar.lng, RADAR_RADIUS, 0));
      setScreen({ x: p.x, y: p.y, r: Math.hypot(edge.x - p.x, edge.y - p.y) });
    };
    const frame = requestAnimationFrame(update);
    map.on("move", update);
    return () => {
      cancelAnimationFrame(frame);
      map.off("move", update);
    };
  }, [radar]);

  // ---------- derived ----------
  const visibleAssets = useMemo(
    () => data.assets.filter((a) => active.has(a.category)),
    [data.assets, active],
  );
  const near = useMemo(
    () => (radar ? nearby(visibleAssets, radar, RADAR_RADIUS) : []),
    [visibleAssets, radar],
  );
  const pointed = useMemo(
    () => (compass.heading !== null ? pointedAsset(near, compass.heading, POINT_HALF_ANGLE) : null),
    [near, compass.heading],
  );
  const counts = useMemo(() => {
    const c = Object.fromEntries(CATEGORY_ORDER.map((k) => [k, 0])) as Record<AssetCategory, number>;
    if (!view) return c;
    const [w, s, e, n] = view.bbox;
    for (const a of data.assets) {
      if (a.lng >= w && a.lng <= e && a.lat >= s && a.lat <= n) c[a.category]++;
    }
    return c;
  }, [data.assets, view]);

  const selected = selectedId ? data.assets.find((a) => a.id === selectedId) : undefined;
  const selectedRel = selected ? near.find((n) => n.asset.id === selected.id) : undefined;

  const toggleCategory = (cat: AssetCategory) =>
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });

  const focusAsset = (id: string) => {
    setSelectedId(id);
    const a = data.assets.find((x) => x.id === id);
    if (a) mapRef.current?.easeTo({ center: [a.lng, a.lat], zoom: Math.max(mapRef.current.getZoom(), 15) });
  };

  // ---------- UI ----------
  const glass = { background: "var(--panel-glass)", borderColor: "var(--border)" };

  return (
    <div className="fixed inset-0">
      {/* w/h, not absolute+inset: mapbox-gl.css forces .mapboxgl-map to position:relative,
          which would collapse an inset-positioned container to zero height. */}
      <div ref={container} className="w-full h-full" />

      {screen && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute rounded-full"
            style={{
              left: screen.x - screen.r,
              top: screen.y - screen.r,
              width: screen.r * 2,
              height: screen.r * 2,
              background: `conic-gradient(from 0deg, transparent 0deg, transparent 290deg, ${SWEEP}55 360deg)`,
              animation: "radar-sweep 4s linear infinite",
            }}
          />
          <div
            className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full border-2 border-white"
            style={{ left: screen.x, top: screen.y, background: "#3b82f6", boxShadow: "0 0 12px #3b82f6" }}
          />
        </div>
      )}

      {/* header */}
      <header className="absolute top-0 inset-x-0 z-10 p-3 sm:p-4 flex flex-col gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <Link
            href="/"
            aria-label="Zurück zu TURF"
            className="p-2 rounded-full border backdrop-blur"
            style={glass}
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="px-3 py-1.5 rounded-full border backdrop-blur flex items-baseline gap-2" style={glass}>
            <span className="text-sm font-black tracking-widest">INFRA RADAR</span>
            <span className="text-[10px] uppercase tracking-widest" style={{ color: "var(--fg2)" }}>
              Prototyp
            </span>
          </div>
          <button
            onClick={toggleTheme}
            aria-label="Farbschema wechseln"
            className="ml-auto p-2 rounded-full border backdrop-blur"
            style={glass}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pointer-events-auto pb-1 -mx-1 px-1">
          {CATEGORY_ORDER.map((cat) => {
            const meta = CATEGORIES[cat];
            const on = active.has(cat);
            return (
              <button
                key={cat}
                onClick={() => toggleCategory(cat)}
                aria-pressed={on}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium backdrop-blur transition-opacity"
                style={{ ...glass, opacity: on ? 1 : 0.45 }}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
                {meta.label}
                <span style={{ color: "var(--fg2)" }}>{counts[cat]}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* status */}
      <div className="absolute z-10 left-3 sm:left-4 bottom-10 flex flex-col gap-1.5 items-start pointer-events-none">
        {data.zoomedOut && (
          <Status icon={<ZoomIn className="w-3.5 h-3.5" />} text="Hineinzoomen, um Anlagen zu laden" />
        )}
        {data.loading > 0 && (
          <Status icon={<LoaderCircle className="w-3.5 h-3.5 animate-spin" />} text="Lade Anlagen …" />
        )}
        {data.error && (
          <Status icon={<TriangleAlert className="w-3.5 h-3.5 text-amber-400" />} text={data.error} />
        )}
        {notice && <Status icon={<Radar className="w-3.5 h-3.5" />} text={notice} />}
      </div>

      {/* radar controls */}
      <div className="absolute z-10 right-3 sm:right-4 bottom-10 flex flex-col gap-2 items-end">
        {radar && (
          <button
            onClick={compass.heading === null && compass.state !== "waiting" ? compass.enable : compass.disable}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full border backdrop-blur text-sm font-medium"
            style={glass}
          >
            <Compass className="w-4 h-4" />
            {compass.state === "on"
              ? "Zeigen beenden"
              : compass.state === "waiting"
                ? "Warte auf Kompass …"
                : compass.state === "denied"
                  ? "Kompass nicht erlaubt"
                  : compass.state === "unsupported"
                    ? "Kein Kompass"
                    : "Was ist das? (Zeigen)"}
          </button>
        )}
        <button
          onClick={radar ? stopRadar : startRadar}
          className="flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold shadow-lg"
          style={
            radar
              ? { background: "var(--chip-active-bg)", color: "var(--chip-active-fg)" }
              : { background: SWEEP, color: "#0a0a0a" }
          }
        >
          <Radar className="w-4 h-4" />
          {radar ? "Radar aus" : "Radar"}
        </button>
      </div>

      {/* what am I pointing at */}
      {radar && compass.heading !== null && !selected && (
        <button
          onClick={() => pointed && focusAsset(pointed.asset.id)}
          className="absolute z-10 left-1/2 -translate-x-1/2 top-28 px-4 py-2.5 rounded-2xl border backdrop-blur text-sm text-left"
          style={glass}
        >
          {pointed ? (
            <>
              <span className="block text-[10px] uppercase tracking-widest" style={{ color: "var(--fg2)" }}>
                Du zeigst auf
              </span>
              <span className="font-semibold">
                {pointed.asset.name ?? CATEGORIES[pointed.asset.category].label}
              </span>{" "}
              <span style={{ color: "var(--fg2)" }}>· {formatDistance(pointed.distance)}</span>
            </>
          ) : (
            <span style={{ color: "var(--fg2)" }}>Richte das Handy auf eine Anlage …</span>
          )}
        </button>
      )}

      {/* nearby list */}
      {radar && !selected && (
        <section
          className="absolute z-10 left-3 right-3 bottom-[9.5rem] sm:bottom-auto sm:right-auto sm:top-28 sm:left-4 sm:w-72 rounded-2xl border backdrop-blur max-h-[30dvh] sm:max-h-[60dvh] overflow-y-auto"
          style={glass}
        >
          <h2
            className="sticky top-0 px-4 pt-3 pb-2 text-[10px] font-bold uppercase tracking-widest backdrop-blur"
            style={{ color: "var(--fg2)" }}
          >
            Im Umkreis von {formatDistance(RADAR_RADIUS)} · {near.length}
          </h2>
          {near.length === 0 ? (
            <p className="px-4 pb-4 text-sm" style={{ color: "var(--fg2)" }}>
              {data.loading > 0 ? "Suche …" : "Keine Anlagen in der Nähe gefunden."}
            </p>
          ) : (
            <ul className="pb-2">
              {near.slice(0, 50).map(({ asset, distance, bearing }) => (
                <li key={asset.id}>
                  <button
                    onClick={() => focusAsset(asset.id)}
                    className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-[var(--hover-surface)]"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: CATEGORIES[asset.category].color }}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm truncate">
                        {asset.name ?? CATEGORIES[asset.category].label}
                      </span>
                      <span className="block text-[11px] truncate" style={{ color: "var(--fg2)" }}>
                        {asset.name
                          ? CATEGORIES[asset.category].label
                          : (asset.operator ?? "ohne Namen")}
                      </span>
                    </span>
                    <span className="text-xs tabular-nums text-right" style={{ color: "var(--fg2)" }}>
                      {formatDistance(distance)}
                      <br />
                      {compassLabel(bearing)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {selected && (
        <AssetPanel
          asset={selected}
          relative={selectedRel}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

function Status({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur text-xs"
      style={{ background: "var(--panel-glass)", borderColor: "var(--border)" }}
    >
      {icon}
      {text}
    </div>
  );
}
