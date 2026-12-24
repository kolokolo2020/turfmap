import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceKm, filterSites, findSite, nearest, normalize, sectionOf, tourEstimate, directionsUrl, parseMarks, toggleSaved, toggleVisited } from "../src/lib/hamburg.ts";
import type { Site } from "../src/lib/hamburg.ts";
import { SITES } from "../src/data/hamburg/sites.ts";
import { TOURS } from "../src/data/hamburg/tours.ts";

const site = (o: Partial<Site>): Site => ({
  id: "x", name: "X", place: "Hamburg", category: "bunker", lat: 53.55, lng: 9.99,
  from: 1940, era: "1940", summary: "", today: "", visit: "aussen", source: "https://example.org", ...o,
});

const A = site({ id: "a", name: "Flakbunker Feldstraße", from: 1942 });
const B = site({ id: "b", name: "Schloss", place: "Glückstadt", category: "historisch", from: 1617, lat: 53.79, lng: 9.42 });
const C = site({ id: "c", name: "Museum", category: "museum", from: 1983 });
const ALL = [A, B, C];
const base = { category: "alle" as const, year: 2026, query: "" };

test("normalize folds umlauts, ß and case", () => {
  assert.equal(normalize("Glückstadt Straße"), normalize("glueckstadt STRASSE"));
});

test("filterSites filters by category, year and query together", () => {
  assert.deepEqual(filterSites(ALL, base), ALL);
  assert.deepEqual(filterSites(ALL, { ...base, category: "museum" }), [C]);
  assert.deepEqual(filterSites(ALL, { ...base, year: 1942 }), [A, B]);
  assert.deepEqual(filterSites(ALL, { ...base, year: 1900 }), [B]);
  assert.deepEqual(filterSites(ALL, { ...base, query: "  glueckstadt " }), [B]);
  assert.deepEqual(filterSites(ALL, { ...base, query: "feldstrasse flak" }), [A]);
  assert.deepEqual(filterSites(ALL, { ...base, query: "gibtsnicht" }), []);
});

test("distanceKm and nearest order by distance", () => {
  const d = distanceKm({ lat: 53.55, lng: 9.99 }, { lat: 53.87, lng: 10.69 }); // Lübeck
  assert.ok(d > 55 && d < 62, String(d));
  const r = nearest(ALL, { lat: 53.79, lng: 9.42 }, 2);
  assert.equal(r.length, 2);
  assert.equal(r[0].site.id, "b");
  assert.ok(r[0].km < 0.1);
});

test("findSite tolerates missing and unknown ids", () => {
  assert.equal(findSite(ALL, "b"), B);
  assert.equal(findSite(ALL, "nope"), null);
  assert.equal(findSite(ALL, null), null);
});

test("sectionOf: visitable and Bundeswehr sites are today, the rest is history", () => {
  assert.equal(sectionOf(site({ visit: "offen" })), "heute");
  assert.equal(sectionOf(site({ category: "bundeswehr", visit: "nicht" })), "heute");
  assert.equal(sectionOf(site({ visit: "aussen" })), "historisch");
  assert.equal(sectionOf(site({ visit: "nicht" })), "historisch");
});

test("tours: known stops, no Bundeswehr sites, sensible lengths", () => {
  assert.equal(new Set(TOURS.map((t) => t.id)).size, TOURS.length);
  for (const t of TOURS) {
    const stops = t.stops.map((id) => findSite(SITES, id));
    assert.ok(stops.length >= 3 && new Set(t.stops).size === stops.length, t.id);
    for (const s of stops) assert.ok(s && s.category !== "bundeswehr", t.id);
    const { km } = tourEstimate(stops as Site[], t.mode);
    assert.ok(km > 0 && km <= (t.mode === "walking" ? 12 : 200), `${t.id} ${km} km`);
  }
});

test("marks: saving, ticking off and broken storage", () => {
  let m = toggleSaved({}, "a");
  assert.deepEqual(m, { a: false });
  m = toggleVisited(m, "a");
  m = toggleVisited(m, "b");
  assert.deepEqual(m, { a: true, b: true });
  assert.deepEqual(toggleVisited(m, "b"), { a: true, b: false });
  assert.deepEqual(toggleSaved(m, "a"), { b: true });
  assert.deepEqual(parseMarks(JSON.stringify(m)), m);
  for (const bad of [null, "", "kaputt", "[1]", "null", '{"a":1}']) assert.deepEqual(parseMarks(bad), {});
});

test("directionsUrl keeps the order of the stops", () => {
  const q = new URL(directionsUrl([A, B, C], "walking")).searchParams;
  assert.equal(q.get("origin"), `${A.lat},${A.lng}`);
  assert.equal(q.get("waypoints"), `${B.lat},${B.lng}`);
  assert.equal(q.get("destination"), `${C.lat},${C.lng}`);
});

test("dataset: 40 to 80 sites, unique ids, every category used", () => {
  assert.ok(SITES.length >= 40 && SITES.length <= 80, String(SITES.length));
  assert.equal(new Set(SITES.map((s) => s.id)).size, SITES.length);
  assert.equal(new Set(SITES.map((s) => s.category)).size, 5);
});

test("dataset: every site is complete, sourced and inside the area", () => {
  for (const s of SITES) {
    assert.match(s.id, /^[a-z0-9-]+$/, s.id);
    assert.match(s.source, /^https:\/\//, s.id);
    assert.ok(s.summary.length > 40 && s.today.length > 5 && s.era, s.id);
    assert.ok(s.from > 700 && s.from <= 2026, s.id);
    assert.ok(distanceKm(s, { lat: 53.55, lng: 9.99 }) <= 110, s.id);
  }
});

test("dataset: active Bundeswehr sites are coarse and carry no photo", () => {
  const active = SITES.filter((s) => s.category === "bundeswehr");
  assert.ok(active.length > 0);
  for (const s of active) {
    assert.equal(s.lat, Math.round(s.lat * 100) / 100, s.id);
    assert.equal(s.lng, Math.round(s.lng * 100) / 100, s.id);
    assert.equal(s.image, undefined, s.id);
    assert.equal(s.visit, "nicht", s.id);
  }
});

test("dataset: every photo names its author, licence and file page", () => {
  for (const s of SITES) {
    if (!s.image) continue;
    assert.match(s.image.src, /^https:\/\/(upload|thumb)\.wikimedia\.org\//, s.id);
    assert.match(s.image.credit, /^.+, (gemeinfrei|CC |GFDL )/, s.id);
    assert.match(s.image.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, s.id);
  }
});
