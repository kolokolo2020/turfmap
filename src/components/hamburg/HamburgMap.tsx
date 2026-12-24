"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { CATEGORIES } from "@/lib/hamburg";
import type { LatLng, Site } from "@/lib/hamburg";
import type { Theme } from "@/hooks/useTheme";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
const STYLES: Record<Theme, string> = {
  dark: "mapbox://styles/mapbox/dark-v11",
  light: "mapbox://styles/mapbox/light-v11",
};
const HOME = { center: [9.99, 53.6] as [number, number], zoom: 8.4 };

const SOURCE = "hh-sites";
const PINS = "hh-pins";
const CLUSTERS = "hh-clusters";
const COUNTS = "hh-counts";
const LABELS = "hh-labels";

function toGeoJSON(sites: Site[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: sites.map((s) => ({
      type: "Feature",
      properties: { id: s.id, name: s.name, color: CATEGORIES[s.category].color },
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
      style: STYLES[styleRef.current],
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
      map.addLayer({
        id: PINS,
        type: "circle",
        source: SOURCE,
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": 8,
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
      map.addLayer({
        id: CLUSTERS,
        type: "circle",
        source: SOURCE,
        filter: ["has", "point_count"],
        paint: {
          "circle-radius": ["step", ["get", "point_count"], 15, 5, 19, 15, 24],
          "circle-color": "#4b5a3c",
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
        },
      });
      const font = ["DIN Pro Medium", "Arial Unicode MS Bold"];
      map.addLayer({
        id: COUNTS,
        type: "symbol",
        source: SOURCE,
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12, "text-font": font },
        paint: { "text-color": "#ffffff" },
      });
      const dark = styleRef.current === "dark";
      map.addLayer({
        id: LABELS,
        type: "symbol",
        source: SOURCE,
        minzoom: 9,
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "name"],
          "text-size": 11,
          "text-font": font,
          "text-offset": [0, 1.2],
          "text-anchor": "top",
        },
        paint: {
          "text-color": dark ? "#f0ede8" : "#17150f",
          "text-halo-color": dark ? "#0a0a0a" : "#ffffff",
          "text-halo-width": 1.5,
        },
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
    mapRef.current?.setStyle(STYLES[theme]);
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
    el.className = "hh-selected";
    el.style.borderColor = CATEGORIES[selected.category].color;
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
      offset: narrow ? [0, -window.innerHeight * 0.22] : [-190, 0],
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
    el.className = "hh-position";
    el.setAttribute("aria-label", "Dein Standort");
    const marker = new mapboxgl.Marker({ element: el }).setLngLat([position.lng, position.lat]).addTo(map);
    return () => { marker.remove(); };
  }, [position]);

  if (!TOKEN) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm">
        Die Karte braucht einen Mapbox-Schlüssel (NEXT_PUBLIC_MAPBOX_TOKEN).
      </div>
    );
  }
  return <div ref={container} className="w-full h-full" />;
}
