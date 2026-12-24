import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "mapbox-gl";
import { PALETTE, SYMBOLS } from "@/lib/hamburg-design";
import type { ChartTheme } from "@/lib/hamburg-design";
import type { Category } from "@/lib/hamburg";

const NAME: ExpressionSpecification = ["coalesce", ["get", "name_de"], ["get", "name"]];
const zoom = (...stops: number[]): ExpressionSpecification =>
  ["interpolate", ["linear"], ["zoom"], ...stops] as ExpressionSpecification;

// Old charts were covered by a web of bearings running out from a compass
// rose. Ours sits offshore in the German Bight, away from every site.
export const ROSE: [number, number] = [8.2, 54.12];
const bearings: GeoJSON.Feature = {
  type: "Feature",
  properties: {},
  geometry: {
    type: "MultiLineString",
    coordinates: Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * 2 * Math.PI;
      const squash = Math.cos((ROSE[1] * Math.PI) / 180);
      return [ROSE, [ROSE[0] + 8 * Math.cos(a), ROSE[1] + 8 * Math.sin(a) * squash]];
    }),
  },
};

// Own basemap on Mapbox's street data. As on a nautical chart, land names are
// upright and water names are italic.
export function chartStyle(theme: ChartTheme): StyleSpecification {
  const p = PALETTE[theme];
  const old = theme.endsWith("-alt");
  const streets = { source: "streets" } as const;
  const classes = (...c: string[]): ExpressionSpecification => ["match", ["get", "class"], c, true, false];
  const label = { "text-color": p.ink, "text-halo-color": p.land, "text-halo-width": 1.4 };

  const layers: LayerSpecification[] = [
    { id: "land", type: "background", paint: { "background-color": p.land } },
    { id: "green", type: "fill", ...streets, "source-layer": "landuse", filter: classes("wood", "park", "scrub", "grass", "cemetery"), paint: { "fill-color": p.green } },
    { id: "town", type: "fill", ...streets, "source-layer": "landuse", filter: classes("residential", "commercial_area", "industrial"), paint: { "fill-color": p.town, "fill-opacity": 0.7 } },
    { id: "waterway", type: "line", ...streets, "source-layer": "waterway", minzoom: 8, paint: { "line-color": p.water, "line-width": zoom(8, 0.6, 14, 4) } },
    { id: "water", type: "fill", ...streets, "source-layer": "water", paint: { "fill-color": p.water } },
    { id: "shallow", type: "line", ...streets, "source-layer": "water", paint: { "line-color": p.shallow, "line-width": zoom(7, 1, 10, 4, 14, 12) } },
    { id: "coast", type: "line", ...streets, "source-layer": "water", paint: { "line-color": p.ink, "line-width": zoom(7, 0.4, 12, 1), "line-opacity": 0.75 } },
    ...(old ? [{ id: "bearings", type: "line", source: "bearings", paint: { "line-color": p.ink, "line-width": 0.7, "line-opacity": 0.2 } } as LayerSpecification] : []),
    { id: "buildings", type: "fill", ...streets, "source-layer": "building", minzoom: 14, paint: { "fill-color": p.ink, "fill-opacity": 0.18 } },
    { id: "roads-small", type: "line", ...streets, "source-layer": "road", minzoom: 12, filter: classes("street", "tertiary", "secondary"), paint: { "line-color": p.ink, "line-opacity": 0.22, "line-width": zoom(12, 0.5, 16, 3) } },
    { id: "roads", type: "line", ...streets, "source-layer": "road", minzoom: 7, filter: classes("motorway", "trunk", "primary"), paint: { "line-color": p.ink, "line-opacity": 0.38, "line-width": zoom(7, 0.5, 12, 1.4, 16, 5) } },
    { id: "rail", type: "line", ...streets, "source-layer": "road", minzoom: 11, filter: classes("major_rail"), paint: { "line-color": p.ink, "line-opacity": 0.35, "line-width": 1, "line-dasharray": [5, 2] } },
    { id: "border", type: "line", ...streets, "source-layer": "admin", filter: ["<=", ["get", "admin_level"], 1], paint: { "line-color": p.inkSoft, "line-width": 1, "line-dasharray": [6, 2, 1, 2], "line-opacity": 0.7 } },
    { id: "water-names-line", type: "symbol", ...streets, "source-layer": "natural_label", minzoom: 9, filter: ["all", classes("river", "canal"), ["==", ["geometry-type"], "LineString"]], layout: { "symbol-placement": "line", "text-field": NAME, "text-font": ["DIN Pro Italic", "Arial Unicode MS Regular"], "text-size": 12, "text-letter-spacing": 0.12 }, paint: { "text-color": p.ink, "text-halo-color": p.water, "text-halo-width": 1.2 } },
    { id: "water-names", type: "symbol", ...streets, "source-layer": "natural_label", filter: ["all", classes("sea", "bay", "water", "reservoir", "ocean"), ["==", ["geometry-type"], "Point"]], layout: { "text-field": NAME, "text-font": ["DIN Pro Italic", "Arial Unicode MS Regular"], "text-size": 13, "text-letter-spacing": 0.1, "text-max-width": 6 }, paint: { "text-color": p.ink, "text-halo-color": p.water, "text-halo-width": 1.2 } },
    { id: "districts", type: "symbol", ...streets, "source-layer": "place_label", minzoom: 11, filter: classes("settlement_subdivision"), layout: { "text-field": NAME, "text-font": ["DIN Pro Regular", "Arial Unicode MS Regular"], "text-size": 11 }, paint: { ...label, "text-color": p.inkSoft } },
    { id: "places", type: "symbol", ...streets, "source-layer": "place_label", filter: ["all", classes("settlement"), ["<=", ["get", "filterrank"], 3]], layout: { "text-field": NAME, "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"], "text-size": ["interpolate", ["linear"], ["get", "symbolrank"], 5, 18, 9, 15, 13, 12], "text-variable-anchor": ["center", "bottom", "top", "left", "right"], "text-radial-offset": 1.2, "text-justify": "auto" }, paint: label },
  ];

  return {
    version: 8,
    glyphs: "mapbox://fonts/mapbox/{fontstack}/{range}.pbf",
    sources: {
      streets: { type: "vector", url: "mapbox://mapbox.mapbox-streets-v8" },
      ...(old && { bearings: { type: "geojson" as const, data: bearings } }),
    },
    layers,
  };
}

const RATIO = 3;
function draw(size: number, paint: (ctx: CanvasRenderingContext2D) => void): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size * RATIO;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(RATIO, RATIO);
  paint(ctx);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

// Map images: "sign-<category>", "sounding" (the ring behind group counts)
// and "rose" (the compass rose of the old chart).
export function chartImages(theme: ChartTheme): { id: string; data: ImageData; pixelRatio: number }[] {
  const p = PALETTE[theme];
  const signs = (Object.keys(SYMBOLS) as Category[]).map((c) => ({
    id: `sign-${c}`,
    pixelRatio: RATIO,
    data: draw(30, (ctx) => {
      const path = new Path2D(SYMBOLS[c]);
      ctx.translate(3, 3);
      ctx.lineJoin = "round";
      ctx.lineWidth = 5;
      ctx.strokeStyle = p.paper;
      ctx.stroke(path);
      ctx.fillStyle = p.paper;
      ctx.fill(path);
      ctx.fillStyle = p.category[c];
      ctx.fill(path, "evenodd");
    }),
  }));
  const sounding = draw(40, (ctx) => {
    ctx.beginPath();
    ctx.arc(20, 20, 18, 0, Math.PI * 2);
    ctx.fillStyle = p.paper;
    ctx.fill();
    ctx.setLineDash([4.4, 2.67]);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = p.ink;
    ctx.stroke();
  });
  const rose = draw(90, (ctx) => {
    ctx.translate(45, 45);
    ctx.lineWidth = 1;
    ctx.strokeStyle = ctx.fillStyle = p.ink;
    for (const r of [26, 29]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Diagonal points first, so the four main ones lie on top.
    for (const i of [1, 3, 5, 7, 0, 2, 4, 6]) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      const tip = i % 2 ? 26 : 42;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * 6, -8);
        ctx.lineTo(0, -tip);
        ctx.closePath();
        ctx.fillStyle = side < 0 ? p.ink : p.paper;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  });
  return [...signs, { id: "rose", data: rose, pixelRatio: RATIO }, { id: "sounding", data: sounding, pixelRatio: RATIO }];
}
