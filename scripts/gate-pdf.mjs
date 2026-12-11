// Release gate, print half: measures the envelope on the printed PDF itself.
// Renders each page in grayscale at 254 dpi (exactly 10 pixels per mm) with
// poppler's pdftoppm, finds the cut and fold lines, and checks the panel sizes
// and the distance from every line and every mark to the paper's edge.
//
//   node scripts/gate-pdf.mjs test-results/gate/envelopes-A4.pdf ...
//
// Prints one JSON line per PDF and exits 1 if any check fails.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PX = 10; // pixels per mm at 254 dpi
const SPEC = { front: [90, 190], back: 90, flap: 40, sideTab: 12, bottomTab: 10, scaleBar: 50 };
const TOL = 1; // mm
const MARGIN = 5; // mm a printer may not reach

function readPGM(file) {
  const buf = readFileSync(file);
  let pos = 0;
  const tokens = [];
  while (tokens.length < 4) {
    while (/\s/.test(String.fromCharCode(buf[pos]))) pos++;
    if (buf[pos] === 0x23) { while (buf[pos] !== 0x0a) pos++; continue; }
    let t = "";
    while (!/\s/.test(String.fromCharCode(buf[pos]))) t += String.fromCharCode(buf[pos++]);
    tokens.push(t);
  }
  pos++;
  const [magic, w, h] = tokens;
  if (magic !== "P5") throw new Error(`not a P5 PGM: ${file}`);
  return { w: +w, h: +h, px: buf.subarray(pos, pos + +w * +h) };
}

// Longest run of pixels passing `test` along a line, allowing tiny gaps from anti-aliasing.
function longestRun(get, n, test, gap = 2) {
  let best = { len: 0, from: 0, to: 0 };
  let start = -1;
  let last = -10;
  for (let i = 0; i < n; i++) {
    if (!test(get(i))) continue;
    if (i - last > gap + 1) start = i;
    last = i;
    if (last - start + 1 > best.len) best = { len: last - start + 1, from: start, to: last };
  }
  return best;
}

// Centres of groups of adjacent indexes (a 0.35 mm stroke spans a few pixels).
function groups(idx) {
  const out = [];
  for (const i of idx) {
    const g = out.at(-1);
    if (g && i - g.at(-1) <= 2) g.push(i);
    else out.push([i]);
  }
  return out.map((g) => ({ at: (g[0] + g.at(-1)) / 2, n: g.length }));
}

const INK = (v) => v < 80; // cut line, text, scale bar
const FOLD = (v) => v >= 95 && v <= 165; // the grey dashed fold lines
const MARK = (v) => v < 250; // anything printed at all

function measurePage({ w, h, px }) {
  const at = (x, y) => px[y * w + x];
  const col = (x) => (y) => at(x, y);
  const row = (y) => (x) => at(x, y);

  // Vertical lines: the front's left cut edge (190 mm) and the side tab's outer edge (162 mm).
  const vInk = [];
  const vFold = [];
  for (let x = 0; x < w; x++) {
    const r = longestRun(col(x), h, INK);
    if (r.len >= 150 * PX) vInk.push({ x, ...r });
    let f = 0;
    for (let y = 0; y < h; y++) if (FOLD(at(x, y))) f++;
    if (f >= 80 * PX) vFold.push(x);
  }
  const left = vInk.filter((v) => v.len >= 185 * PX);
  const tab = vInk.filter((v) => v.len < 185 * PX);
  if (!left.length || !tab.length) return { error: `cut lines not found (long verticals: ${groups(vInk.map((v) => v.x)).length})` };
  const x0 = groups(left.map((v) => v.x))[0].at;
  const xR = groups(tab.map((v) => v.x)).at(-1).at;
  const top = Math.min(...left.map((v) => v.from));
  const yB = Math.max(...left.map((v) => v.to));
  // Skip the soft grey edges of the two solid cut lines.
  const folds = groups(vFold).filter((g) => g.at > x0 + 20 * PX && g.at < xR - 5 * PX).map((g) => g.at);
  if (folds.length < 2) return { error: `fold lines not found (${folds.length})` };
  const [x1, x2] = [folds[0], folds.at(-1)];

  // Horizontal ink runs: flap top (58 mm long), bottom tab bottom (62 mm), scale bar (50 mm).
  const hRuns = [];
  for (let y = 0; y < h; y++) {
    const r = longestRun(row(y), w, INK);
    if (r.len >= 45 * PX) hRuns.push({ y, ...r });
  }
  const pick = (lo, hi, where) => hRuns.filter((r) => r.len >= lo * PX && r.len <= hi * PX && where(r));
  const flapRows = pick(56, 60, (r) => r.from > x1 && r.to < x2 && r.y < top);
  const tabRows = pick(60, 64, (r) => r.from > x1 && r.to < x2 && r.y > yB);
  const barRows = pick(47, 53, (r) => r.y < top - 30 * PX);
  if (!flapRows.length || !tabRows.length) return { error: "flap or bottom tab edge not found" };
  const flapTop = Math.min(...flapRows.map((r) => r.y));
  const tabBottom = Math.max(...tabRows.map((r) => r.y));
  const bar = barRows.length ? Math.max(...barRows.map((r) => r.len)) : 0;

  // Every printed mark, and the outline of the cut lines, against the paper edge.
  let mx0 = w, my0 = h, mx1 = 0, my1 = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (MARK(at(x, y))) {
        if (x < mx0) mx0 = x;
        if (x > mx1) mx1 = x;
        if (y < my0) my0 = y;
        if (y > my1) my1 = y;
      }

  const mm = (v) => +(v / PX).toFixed(1);
  return {
    paper: [mm(w), mm(h)],
    panels: {
      front: [mm(x1 - x0), mm(yB - top)],
      back: mm(x2 - x1),
      flap: mm(top - flapTop),
      sideTab: mm(xR - x2),
      bottomTab: mm(tabBottom - yB),
      scaleBar: mm(bar),
    },
    linesFromEdge: { left: mm(x0), right: mm(w - xR), top: mm(flapTop), bottom: mm(h - tabBottom) },
    inkFromEdge: { left: mm(mx0), right: mm(w - 1 - mx1), top: mm(my0), bottom: mm(h - 1 - my1) },
  };
}

function check(m) {
  if (m.error) return [m.error];
  const fails = [];
  const near = (got, want, what) => Math.abs(got - want) > TOL && fails.push(`${what} ${got} mm, spec ${want} mm`);
  near(m.panels.front[0], SPEC.front[0], "front width");
  near(m.panels.front[1], SPEC.front[1], "front height");
  near(m.panels.back, SPEC.back, "back width");
  near(m.panels.flap, SPEC.flap, "flap");
  near(m.panels.sideTab, SPEC.sideTab, "side tab");
  near(m.panels.bottomTab, SPEC.bottomTab, "bottom tab");
  near(m.panels.scaleBar, SPEC.scaleBar, "50 mm scale bar");
  for (const [side, v] of Object.entries(m.linesFromEdge)) if (v < MARGIN) fails.push(`cut or fold line ${v} mm from the ${side} edge`);
  for (const [side, v] of Object.entries(m.inkFromEdge)) if (v < MARGIN) fails.push(`print ${v} mm from the ${side} edge`);
  return fails;
}

let failed = false;
for (const pdf of process.argv.slice(2)) {
  const dir = mkdtempSync(join(tmpdir(), "gate-pdf-"));
  execFileSync("pdftoppm", ["-r", "254", "-gray", pdf, join(dir, "p")]);
  const pages = readdirSync(dir).filter((f) => f.endsWith(".pgm")).sort();
  const results = pages.map((f) => measurePage(readPGM(join(dir, f))));
  rmSync(dir, { recursive: true, force: true });
  const fails = results.flatMap((r, i) => check(r).map((f) => `page ${i + 1}: ${f}`));
  failed ||= fails.length > 0;
  console.log(JSON.stringify({ pdf, pages: results.length, pass: fails.length === 0, fails, page1: results[0] }));
}
process.exit(failed ? 1 : 0);
