import { test } from "node:test";
import assert from "node:assert/strict";
import { PALETTE, SYMBOLS, contrast, paletteCss } from "../src/lib/hamburg-design.ts";

for (const [theme, p] of Object.entries(PALETTE)) {
  test(`${theme}: text is readable (4.5:1)`, () => {
    const pairs = [
      ["ink/paper", p.ink, p.paper], ["inkSoft/paper", p.inkSoft, p.paper],
      ["magenta/paper", p.magenta, p.paper], ["onMagenta/magenta", p.onMagenta, p.magenta],
      ["ink/land", p.ink, p.land], ["ink/water", p.ink, p.water], ["staffMark/staff", p.staffMark, p.staff],
    ];
    for (const [n, a, b] of pairs) assert.ok(contrast(a, b) >= 4.5, `${n} ${contrast(a, b).toFixed(2)}`);
  });
  test(`${theme}: symbols stand out on every map surface (3:1)`, () => {
    for (const [c, color] of Object.entries(p.category))
      for (const bg of [p.land, p.town, p.green, p.water, p.shallow, p.paper])
        assert.ok(contrast(color, bg) >= 3, `${c} on ${bg}: ${contrast(color, bg).toFixed(2)}`);
  });
}

test("every category has its own shape, and CSS covers both themes", () => {
  assert.equal(new Set(Object.values(SYMBOLS)).size, 5);
  assert.match(paletteCss(), /--ink-soft:.*data-theme="light".*--ink-soft:/);
});
