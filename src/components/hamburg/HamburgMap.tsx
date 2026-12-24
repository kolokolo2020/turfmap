"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { PALETTE } from "@/lib/hamburg-design";
import { ROSE, chartImages, chartStyle } from "./chartStyle";
import type { ChartTheme } from "@/lib/hamburg-design";
import type { LatLng, Site } from "@/lib/hamburg";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
// Keeps the map centred in the area the interface leaves free.
const freeArea = () =>
  window.innerWidth < 768
    ? { top: 150, bottom: 72, left: 0, right: 0 }
    : { top: 0, bottom: 0, left: 424, right: 0 };
const HOME = { center: [9.99, 53.6] as [number, number], zoom: 8.4 };

const SOURCE = "hh-sites";
const PINS = "hh-pins";
const CLUSTERS = "hh-clusters";
const TOUR = "hh-tour";
const TOUR_PINS = "hh-tour-pins";

function toGeoJSON(sites: Site[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: sites.map((s) => ({
      type: "Feature",
      properties: { id: s.id, name: s.name, category: s.category },
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
    })),
  };
}

// The stops of a tour, numbered, plus the course line that joins them.
function tourGeoJSON(stops: Site[]): GeoJSON.FeatureCollection {
  const pins = toGeoJSON(stops).features.map((f, i) => ({
    ...f,
    properties: { ...f.properties, number: String(i + 1), name: `${i + 1}. ${stops[i].name}` },
  }));
  if (stops.length < 2) return { type: "FeatureCollection", features: pins };
  const course: GeoJSON.Feature = {
    type: "Feature",
    properties: {},
    geometry: { type: "LineString", coordinates: stops.map((s) => [s.lng, s.lat]) },
  };
  return { type: "FeatureCollection", features: [course, ...pins] };
}

interface Props {
  sites: Site[];
  tour: Site[] | null; // stops of the open tour, drawn instead of `sites`
  selected: Site | null;
  position: LatLng | null;
  theme: ChartTheme;
  resetKey: number; // bump to fly back to the overview
  onSelect: (id: string | null) => void;
}

export default function HamburgMap({ sites, tour, selected, position, theme, resetKey, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const styleRef = useRef(theme);
  const sitesRef = useRef(sites);
  const onSelectRef = useRef(onSelect);
  // Bumped whenever a style (re)load has rebuilt our source and layers.
  const [styleVersion, setStyleVersion] = useState(0);

  useEffect(() => {
    sitesRef.current = sites;
    onSelectRef.current = onSelect;
  }, [sites, onSelect]);

  useEffect(() => {
    if (!container.current || !TOKEN) return;
    mapboxgl.accessToken = TOKEN;
    const map = new mapboxgl.Map({
      container: container.current,
      style: chartStyle(styleRef.current),
      ...HOME,
      minZoom: 6.5,
      maxZoom: 17,
      projection: { name: "mercator" } as mapboxgl.Projection,
      maxBounds: [[6.5, 51.8], [13.5, 55.4]],
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      locale: {
        "NavigationControl.ZoomIn": "Vergrößern",
        "NavigationControl.ZoomOut": "Verkleinern",
      },
    });
    mapRef.current = map;
    map.setPadding(freeArea());
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-left");
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "bottom-left");

    map.on("style.load", () => {
      map.addSource(SOURCE, {
        type: "geojson",
        data: toGeoJSON(sitesRef.current),
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 40,
      });
      for (const { id, data, pixelRatio } of chartImages(styleRef.current)) {
        if (!map.hasImage(id)) map.addImage(id, data, { pixelRatio });
      }
      const p = PALETTE[styleRef.current];
      if (map.getSource("bearings")) {
        map.addSource("rose", { type: "geojson", data: { type: "Point", coordinates: ROSE } });
        map.addLayer({ id: "rose", type: "symbol", source: "rose", maxzoom: 11, layout: { "icon-image": "rose", "icon-allow-overlap": true, "icon-ignore-placement": true } });
      }
      map.addSource(TOUR, { type: "geojson", data: tourGeoJSON([]) });
      map.addLayer({
        id: "hh-course",
        type: "line",
        source: TOUR,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round" },
        paint: { "line-color": p.magenta, "line-width": 2.5, "line-dasharray": [1, 2.2] },
      });
      map.addLayer({
        id: TOUR_PINS,
        type: "symbol",
        source: TOUR,
        filter: ["==", ["geometry-type"], "Point"],
        layout: {
          "icon-image": ["concat", "sign-", ["get", "category"]],
          "icon-allow-overlap": true,
          // Phones have no room for names; the list below the map has them.
          "text-field": ["get", window.innerWidth < 768 ? "number" : "name"],
          "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
          "text-size": window.innerWidth < 768 ? 17 : 13,
          "text-variable-anchor": ["top", "bottom", "left", "right"],
          "text-radial-offset": 1.5,
          "text-optional": true,
        },
        paint: { "text-color": p.ink, "text-halo-color": p.paper, "text-halo-width": 1.6 },
      });
      map.addLayer({
        id: PINS,
        type: "symbol",
        source: SOURCE,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["concat", "sign-", ["get", "category"]],
          "icon-allow-overlap": true,
          "text-field": ["step", ["zoom"], "", 9, ["get", "name"]],
          "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
          "text-size": 12,
          "text-offset": [0, 2],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: { "text-color": p.ink, "text-halo-color": p.paper, "text-halo-width": 1.6 },
      });
      // Groups read like depth soundings: a plain italic number in a ring.
      map.addLayer({
        id: CLUSTERS,
        type: "symbol",
        source: SOURCE,
        filter: ["has", "point_count"],
        layout: {
          "icon-image": "sounding",
          "icon-size": ["step", ["get", "point_count"], 0.9, 5, 1.1, 15, 1.35],
          "icon-allow-overlap": true,
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["DIN Pro Bold Italic", "Arial Unicode MS Bold"],
          "text-size": ["step", ["get", "point_count"], 14, 5, 17, 15, 20],
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        },
        paint: { "text-color": p.ink },
      });
      setStyleVersion((v) => v + 1);
    });

    map.on("click", (e) => {
      if (!map.getLayer(PINS)) return;
      const pad = 12; // generous hit area for touch
      const hit = map.queryRenderedFeatures(
        [[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]],
        { layers: [TOUR_PINS, PINS, CLUSTERS] }
      )[0];
      if (!hit) return onSelectRef.current(null);
      if (hit.properties?.id) return onSelectRef.current(hit.properties.id as string);
      const center = (hit.geometry as GeoJSON.Point).coordinates as [number, number];
      (map.getSource(SOURCE) as mapboxgl.GeoJSONSource).getClusterExpansionZoom(
        hit.properties?.cluster_id as number,
        (err, zoom) => {
          if (!err && zoom != null) map.easeTo({ center, zoom, duration: 600 });
        }
      );
    });
    for (const layer of [TOUR_PINS, PINS, CLUSTERS]) {
      map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
    }

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (styleRef.current === theme) return;
    styleRef.current = theme;
    // diff: false forces a full reload, so "style.load" re-adds our layers.
    mapRef.current?.setStyle(chartStyle(theme), { diff: false } as Parameters<mapboxgl.Map["setStyle"]>[1]);
  }, [theme]);

  // Filtering replaces the data, so cluster counts only include visible sites.
  useEffect(() => {
    const source = mapRef.current?.getSource(SOURCE) as mapboxgl.GeoJSONSource | undefined;
    source?.setData(toGeoJSON(tour ? [] : sites));
    const course = mapRef.current?.getSource(TOUR) as mapboxgl.GeoJSONSource | undefined;
    course?.setData(tourGeoJSON(tour ?? []));
  }, [sites, tour, styleVersion]);

  useEffect(() => {
    if (!tour) return;
    const bounds = new mapboxgl.LngLatBounds();
    for (const s of tour) bounds.extend([s.lng, s.lat]);
    const free = freeArea();
    // On phones the list of stops covers the lower part of the map.
    const narrow = window.innerWidth < 768;
    if (narrow) free.bottom = window.innerHeight * 0.42;
    // Mapbox keeps this padding afterwards, so every other move sets its own.
    mapRef.current?.fitBounds(bounds, {
      padding: { top: free.top + 30, bottom: free.bottom + 45, left: free.left + 60, right: narrow ? 90 : 60 },
      duration: 900,
    });
  }, [tour]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleVersion || !selected) return;
    const el = document.createElement("div");
    el.className = "sk-fix";
    const marker = new mapboxgl.Marker({ element: el }).setLngLat([selected.lng, selected.lat]).addTo(map);
    return () => { marker.remove(); };
  }, [selected, styleVersion]);

  useEffect(() => {
    if (!selected) return;
    const narrow = window.innerWidth < 768;
    mapRef.current?.flyTo({
      padding: freeArea(),
      center: [selected.lng, selected.lat],
      zoom: selected.category === "bundeswehr" ? 11 : 13.5,
      // Keep the pin clear of the bottom sheet (phone) or side panel (desktop).
      offset: narrow ? [0, 36 - window.innerHeight * 0.31] : [-194, 0],
      duration: 900,
    });
  }, [selected]);

  useEffect(() => {
    if (resetKey) mapRef.current?.flyTo({ ...HOME, padding: freeArea(), duration: 900 });
  }, [resetKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !position) return;
    const el = document.createElement("div");
    el.className = "sk-position";
    el.setAttribute("aria-label", "Dein Standort");
    const marker = new mapboxgl.Marker({ element: el }).setLngLat([position.lng, position.lat]).addTo(map);
    return () => { marker.remove(); };
  }, [position]);

  if (!TOKEN) {
    return (
      <div className="sk-empty">
        Die Karte braucht einen Mapbox-Schlüssel (NEXT_PUBLIC_MAPBOX_TOKEN).
      </div>
    );
  }
  return <div ref={container} className="w-full h-full" />;
}
