import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildQuery,
  classify,
  parseOverpass,
  parsePowerKw,
  parseVoltageKv,
  type OverpassResponse,
} from "./overpass";
import { angleDiff, bearingDeg, cellBBox, cellsForBBox, distanceM, formatDistance } from "./geo";

test("parsePowerKw handles units, decimals and junk", () => {
  assert.equal(parsePowerKw("5 MW"), 5000);
  assert.equal(parsePowerKw("750kW"), 750);
  assert.equal(parsePowerKw("1,2 MWp"), 1200);
  assert.equal(parsePowerKw("2 GW"), 2_000_000);
  assert.equal(parsePowerKw("yes"), undefined);
  assert.equal(parsePowerKw(undefined), undefined);
});

test("parseVoltageKv takes the highest voltage", () => {
  assert.equal(parseVoltageKv("380000;110000"), 380);
  assert.equal(parseVoltageKv("110000"), 110);
  assert.equal(parseVoltageKv("unknown"), undefined);
});

test("classify maps OSM tags to categories", () => {
  assert.equal(classify({ power: "substation" }), "substation");
  assert.equal(classify({ power: "substation", substation: "minor_distribution" }), null);
  assert.equal(classify({ power: "plant", "plant:source": "solar" }), "solar");
  assert.equal(classify({ power: "generator", "generator:source": "wind" }), "wind");
  assert.equal(classify({ power: "plant", "plant:source": "battery" }), "storage");
  assert.equal(classify({ power: "plant", "plant:source": "gas" }), "plant");
  assert.equal(classify({ man_made: "mast", "tower:type": "communication" }), "telecom");
  assert.equal(classify({ man_made: "mast", "tower:type": "lighting" }), null);
  assert.equal(classify({ telecom: "data_center" }), "data_center");
  assert.equal(classify({ amenity: "charging_station" }), "charging");
  assert.equal(classify({ amenity: "charging_station", access: "private" }), null);
});

test("buildQuery puts the bbox in Overpass order (s,w,n,e)", () => {
  const q = buildQuery([13.3, 52.5, 13.4, 52.6]);
  assert.match(q, /\[bbox:52\.5,13\.3,52\.6,13\.4\]/);
  assert.match(q, /way\["power"="line"\]/);
});

const fixture: OverpassResponse = {
  elements: [
    {
      type: "way",
      id: 1,
      bounds: { minlat: 52.5, minlon: 13.3, maxlat: 52.51, maxlon: 13.32 },
      tags: { power: "plant", "plant:source": "solar", name: "Solarpark Test", "plant:output:electricity": "8 MW" },
    },
    // panel row inside the park → dropped
    {
      type: "way",
      id: 2,
      bounds: { minlat: 52.502, minlon: 13.305, maxlat: 52.503, maxlon: 13.31 },
      tags: { power: "generator", "generator:source": "solar" },
    },
    // tiny unnamed rooftop → dropped
    {
      type: "way",
      id: 3,
      bounds: { minlat: 52.6, minlon: 13.4, maxlat: 52.60005, maxlon: 13.40005 },
      tags: { power: "generator", "generator:source": "solar" },
    },
    // standalone field array outside any park → kept
    {
      type: "way",
      id: 4,
      bounds: { minlat: 52.55, minlon: 13.35, maxlat: 52.552, maxlon: 13.353 },
      tags: { power: "generator", "generator:source": "solar" },
    },
    {
      type: "node",
      id: 5,
      lat: 52.52,
      lon: 13.4,
      tags: { power: "substation", voltage: "380000;110000", substation: "transmission", operator: "50Hertz" },
    },
    {
      type: "way",
      id: 6,
      geometry: [{ lat: 52.5, lon: 13.3 }, null, { lat: 52.6, lon: 13.4 }],
      tags: { power: "line", voltage: "380000" },
    },
    { type: "node", id: 7, lat: 1, lon: 1, tags: { amenity: "cafe" } },
  ],
};

test("parseOverpass builds assets and lines", () => {
  const { assets, lines } = parseOverpass(fixture);
  const ids = assets.map((a) => a.id).sort();
  assert.deepEqual(ids, ["osm:node/5", "osm:way/1", "osm:way/4"]);

  const park = assets.find((a) => a.id === "osm:way/1")!;
  assert.equal(park.category, "solar");
  assert.equal(park.capacityKw, 8000);
  assert.equal(park.name, "Solarpark Test");
  assert.ok(Math.abs(park.lat - 52.505) < 1e-9);

  const sub = assets.find((a) => a.id === "osm:node/5")!;
  assert.deepEqual(
    sub.facts.find((f) => f.label === "Spannung"),
    { label: "Spannung", value: "380 kV / 110 kV" },
  );
  assert.equal(sub.facts.find((f) => f.label === "Typ")?.value, "Übertragungsnetz");

  assert.equal(lines.length, 1);
  assert.equal(lines[0].voltageKv, 380);
  assert.equal(lines[0].coords.length, 2);
});

test("geo helpers", () => {
  // Berlin TV tower → Brandenburg Gate ≈ 2.4 km, roughly west
  const d = distanceM(52.5208, 13.4094, 52.5163, 13.3777);
  assert.ok(d > 2100 && d < 2400, `distance ${d}`);
  const b = bearingDeg(52.5208, 13.4094, 52.5163, 13.3777);
  assert.ok(b > 250 && b < 270, `bearing ${b}`);
  assert.equal(angleDiff(350, 10), 20);
  assert.equal(angleDiff(90, 270), 180);
  assert.equal(formatDistance(345), "350 m");
  assert.equal(formatDistance(2400), "2,4 km");
});

test("grid cells cover the viewport with stable boxes", () => {
  const cells = cellsForBBox([13.31, 52.49, 13.52, 52.55]);
  assert.equal(cells.length, 3 * 2);
  assert.deepEqual(cellBBox(133, 524), [13.3, 52.4, 13.4, 52.5]);
  // exact cell edge must not slip into the neighbouring cell through float error
  assert.deepEqual(cellsForBBox([13.3, 52.4, 13.35, 52.45]), [{ x: 133, y: 524 }]);
});

test("nearby + pointedAsset pick the object in front of you", async () => {
  const { nearby, pointedAsset } = await import("./radar");
  const mk = (id: string, lat: number, lng: number) => ({
    id, category: "substation" as const, lat, lng, facts: [], sourceUrl: "",
  });
  const me = { lat: 52.52, lng: 13.4 };
  const north = mk("north", 52.525, 13.4); // ~560 m north
  const east = mk("east", 52.52, 13.41); // ~680 m east
  const far = mk("far", 52.6, 13.4); // ~9 km north, outside radius
  const list = nearby([far, east, north], me, 2000);
  assert.deepEqual(list.map((n) => n.asset.id), ["north", "east"]);
  assert.equal(pointedAsset(list, 5)?.asset.id, "north");
  assert.equal(pointedAsset(list, 88)?.asset.id, "east");
  assert.equal(pointedAsset(list, 200), null);
});

test("destination/circleRing round-trip through distanceM", async () => {
  const { destination, circleRing } = await import("./geo");
  const [lng, lat] = destination(52.52, 13.4, 1000, 90);
  assert.ok(Math.abs(distanceM(52.52, 13.4, lat, lng) - 1000) < 0.5);
  const ring = circleRing(52.52, 13.4, 500, 8);
  assert.equal(ring.length, 9);
  assert.deepEqual(ring[0], ring[8].map((v, i) => (Math.abs(v - ring[0][i]) < 1e-9 ? ring[0][i] : v)));
});
