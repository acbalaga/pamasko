// Release gate checks that don't need a browser. See GATE.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { peso, plan, DEFAULT_BILLS } from "../public/plan.js";
import { COLORS } from "../public/envelope.js";

test("pesos read ₱1,234 everywhere", () => {
  const cases = [[0, "₱0"], [50, "₱50"], [999, "₱999"], [1000, "₱1,000"], [1234, "₱1,234"], [12345, "₱12,345"], [999.6, "₱1,000"], [1000000, "₱1,000,000"]];
  for (const [n, want] of cases) assert.equal(peso(n), want);
});

const kid = (i, age = "gradeschool", tier = "regular", fixed = null) => ({ id: String(i), age, tier, fixed });
const sumBills = (b) => Object.entries(b).reduce((s, [d, n]) => s + Number(d) * n, 0);

test("totals match the sum of the envelopes with 0, 1 and 35 inaanak", () => {
  const none = plan({ budget: 10000, bufferPct: 10, bills: DEFAULT_BILLS, thick: true, kids: [] });
  assert.equal(none.ok, false);
  assert.equal(none.error, "no-kids");
  for (const n of [1, 35]) {
    const kids = Array.from({ length: n }, (_, i) => kid(i, ["baby", "kid", "gradeschool", "teen", "adult"][i % 5], ["close", "regular", "rare"][i % 3]));
    if (n > 1) kids[0].fixed = 2000;
    const p = plan({ budget: 123456, bufferPct: 10, bills: DEFAULT_BILLS, thick: true, kids });
    assert.ok(p.ok, `${n} inaanak`);
    const envelopes = p.rows.reduce((s, r) => s + r.amount, 0);
    for (const r of p.rows) assert.equal(sumBills(r.bills), r.amount);
    assert.equal(sumBills(p.totals), envelopes + p.reserve, `bank list ${n}`);
    assert.equal(envelopes + p.reserve + p.leftover, 123456, `budget ${n}`);
  }
});

test('no "Ninong Mode" left in anything the page ships', () => {
  const dir = new URL("../public/", import.meta.url);
  for (const f of readdirSync(dir, { recursive: true })) {
    if (!/\.(html|js|css|svg|txt)$/.test(f) || f.startsWith("fonts")) continue;
    const text = readFileSync(new URL(f, dir), "utf8");
    assert.doesNotMatch(text, /ninong\s+mode|ninang\s+mode/i, f);
  }
});

// WCAG contrast, from relative luminance. A black-and-white printer keeps
// luminance and drops hue, so this is the contrast that survives grayscale.
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// Many printer drivers use the older luma weights instead.
const luma = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const y = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return y <= 0.04045 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4;
};
const ratio = (f, a, b) => {
  const [x, y] = [f(a), f(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("envelope text and lines stay legible in black and white", () => {
  const { INK, MUTED, LINE, FRONT, BACK, FLAP_FILL, PAPER } = COLORS;
  const text = [[INK, FRONT], [MUTED, FRONT], [MUTED, BACK], [INK, PAPER], [MUTED, PAPER]];
  const lines = [[LINE, FRONT], [LINE, BACK], [LINE, FLAP_FILL], [LINE, PAPER], [INK, PAPER], [INK, FRONT], [INK, BACK], [INK, FLAP_FILL]];
  for (const f of [lum, luma]) {
    for (const [a, b] of text) assert.ok(ratio(f, a, b) >= 4.5, `text ${a} on ${b}: ${ratio(f, a, b).toFixed(2)}`);
    for (const [a, b] of lines) assert.ok(ratio(f, a, b) >= 3, `line ${a} on ${b}: ${ratio(f, a, b).toFixed(2)}`);
  }
});

// PNG width, height and colour type from the IHDR chunk.
const pngInfo = (path) => {
  const b = readFileSync(path);
  assert.equal(b.toString("latin1", 1, 4), "PNG", `${path} is not a PNG`);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colourType: b[25] };
};

test("home-screen icons exist at the sizes the manifest and head say", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal(manifest.short_name, "Pamasko");
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"), "has a maskable icon");
  for (const icon of manifest.icons) {
    const { w, h } = pngInfo("public" + icon.src);
    assert.equal(`${w}x${h}`, icon.sizes, icon.src);
  }
  const html = readFileSync("public/index.html", "utf8");
  assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon.png">/);
  // iOS fills transparent corners with black, so the touch icon has no alpha channel
  const touch = pngInfo("public/icons/apple-touch-icon.png");
  assert.deepEqual([touch.w, touch.h, touch.colourType], [180, 180, 2]);
});
