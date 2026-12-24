"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { PALETTE } from "@/lib/hamburg-design";
import { chartImages, chartStyle } from "./chartStyle";
import type { LatLng, Site } from "@/lib/hamburg";
import type { Theme } from "@/hooks/useTheme";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
// Keeps the map centred in the area the interface leaves free.
const freeArea = () =>
  window.innerWidth < 768
    ? { top: 104, bottom: 72, left: 0, right: 0 }
    : { top: 0, bottom: 0, left: 424, right: 0 };
const HOME = { center: [9.99, 53.6] as [number, number], zoom: 8.4 };

const SOURCE = "hh-sites";
const PINS = "hh-pins";
const CLUSTERS = "hh-clusters";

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

interface Props {
  sites: Site[];
  selected: Site | null;
  position: LatLng | null;
  theme: Theme;
  resetKey: number; // bump to fly back to the overview
  onSelect: (id: string | null) => void;
}

export default function HamburgMap({ sites, selected, position, theme, resetKey, onSelect }: Props) {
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
        { layers: [PINS, CLUSTERS] }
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
    for (const layer of [PINS, CLUSTERS]) {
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
    source?.setData(toGeoJSON(sites));
  }, [sites, styleVersion]);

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
      center: [selected.lng, selected.lat],
      zoom: selected.category === "bundeswehr" ? 11 : 13.5,
      // Keep the pin clear of the bottom sheet (phone) or side panel (desktop).
      offset: narrow ? [0, 36 - window.innerHeight * 0.31] : [-194, 0],
      duration: 900,
    });
  }, [selected]);

  useEffect(() => {
    if (resetKey) mapRef.current?.flyTo({ ...HOME, duration: 900 });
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
