// A cut-and-fold envelope, drawn in millimetres as one SVG per printed page.
//
// Flat layout (printed side up):
//
//            +-----------+
//            |   flap    |
//   +--------+-----------+
//   |        |           |+
//   | front  |   back    || side tab
//   |        |           |+
//   +--------+--+-----+--+
//               | tab |
//               +-----+
//
// The back folds under the front along the middle line, so both printed
// faces end up outside. The tabs fold under first and get the glue. The flap
// comes down over the front, which turns it 180 degrees, so anything drawn
// on it is drawn upside down here.
//
// Philippine bills, paper and polymer, are all 160 x 66 mm. A 90 x 190 mm
// envelope takes them flat, standing up. After the glue tabs, the inside is
// 78 x 180 mm, so a bill still fits if the page prints at 90% by mistake.

const NS = "http://www.w3.org/2000/svg";

export const W = 90; // finished width
export const H = 190; // finished height
const FLAP = 40;
const TAB = 12; // side glue tab
const BTAB = 10; // bottom glue tab

// Usable inside, after the glued tabs.
export const INNER = { w: W - TAB, h: H - BTAB };
const HEAD = 16; // instructions above the envelope
const PAD = 1;
const SCALE = "Print at 100% scale. This bar should measure 50 mm:";

const INK = "#1e2a44";
const MUTED = "#56627a";
const LINE = "#6f7c6b";
const FRONT = "#f6f9f3";
const BACK = "#eef3ea";
const FLAP_FILL = "#e2eadf";
const BILLS = ["#e2832f", "#c63f3a", "#7d5ba6", "#2f7d4d", "#e0b12e", "#2f6dad"];
// For the black-and-white check in the tests.
export const COLORS = { INK, MUTED, LINE, FRONT, BACK, FLAP_FILL, PAPER: "#ffffff" };
const FONT = '"Atkinson Hyperlegible Next", system-ui, sans-serif';

function el(name, attrs = {}, text) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (text != null) n.textContent = text;
  return n;
}

function txt(x, y, text, { size, weight = 400, fill = INK, anchor = "start", rotate = 0, length } = {}) {
  const attrs = { x, y, "font-family": FONT, "font-size": size, "font-weight": weight, fill, "text-anchor": anchor };
  if (rotate) attrs.transform = `rotate(${rotate} ${x} ${y})`;
  if (length) {
    attrs.textLength = length;
    attrs.lengthAdjust = "spacingAndGlyphs";
  }
  return el("text", attrs, text);
}

let ctx;
// Width of `text` at font-size 1, in the same units as the font size.
function widthAt1(text, weight) {
  ctx ??= document.createElement("canvas").getContext?.("2d") ?? null;
  if (!ctx || typeof ctx.measureText !== "function") return text.length * 0.56;
  ctx.font = `${weight} 100px ${FONT}`;
  const w = ctx.measureText(text).width;
  return w > 0 ? w / 100 : text.length * 0.56;
}

// Biggest size up to `max` that keeps `text` inside `maxW`.
const fitSize = (text, maxW, max, weight) => Math.min(max, maxW / widthAt1(text, weight));

// One line if the name fits big enough, else two balanced lines.
export function nameLines(name, maxW = W - 16) {
  const one = fitSize(name, maxW, 15, 700);
  const words = name.split(/\s+/).filter(Boolean);
  if (one >= 10 || words.length < 2) return { lines: [name], size: Math.max(one, 6) };
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const size = Math.min(fitSize(a, maxW, 13, 700), fitSize(b, maxW, 13, 700));
    if (!best || size > best.size) best = { lines: [a, b], size };
  }
  return best.size > one ? { ...best, size: Math.max(best.size, 6) } : { lines: [name], size: Math.max(one, 6) };
}

// Faint rings like the security print on a bank slip.
function rings(group, cx, cy, from, to, step) {
  for (let r = from; r <= to; r += step) {
    group.append(el("circle", { cx, cy, r, fill: "none", stroke: INK, "stroke-width": 0.14, "stroke-opacity": 0.09 }));
  }
}

/**
 * @param {object} o
 * @param {string} o.to        name, or "" for a spare envelope with a blank line
 * @param {string} o.from      e.g. "From Ninong Fred"
 * @param {string} [o.amount]  printed only when given
 * @param {number} o.year
 * @param {string} o.id        unique per page, for clip paths
 * @param {boolean} [o.head]   print the cut and fold instructions above
 */
export function envelopeSVG({ to, from, amount, year, id, head = true }) {
  const top = (head ? HEAD : 0) + FLAP; // y of the envelope's top edge
  const x0 = 0;
  const x1 = W; // middle fold
  const x2 = 2 * W; // back's open edge, where the side tab starts
  const yB = top + H; // bottom edge
  const vbTop = head ? 0 : top - FLAP;
  const vbW = x2 + TAB + 2 * PAD;
  const vbH = yB + BTAB - vbTop + 2 * PAD;

  const svg = el("svg", {
    xmlns: NS,
    viewBox: `${-PAD} ${vbTop - PAD} ${vbW} ${vbH}`,
    width: `${vbW}mm`,
    height: `${vbH}mm`,
    class: "env-svg",
  });
  const defs = el("defs");
  svg.append(defs);
  const clip = (name, shape) => {
    const c = el("clipPath", { id: `${id}-${name}` });
    c.append(shape);
    defs.append(c);
    return `url(#${id}-${name})`;
  };

  // Flap: a soft tongue on the back's top edge.
  const flapPath = `M ${x1} ${top} L ${x1} ${top - 24} Q ${x1} ${top - FLAP} ${x1 + 16} ${top - FLAP} L ${x2 - 16} ${top - FLAP} Q ${x2} ${top - FLAP} ${x2} ${top - 24} L ${x2} ${top} Z`;
  const sideTab = `${x2},${top + 6} ${x2 + TAB},${top + 14} ${x2 + TAB},${yB - 14} ${x2},${yB - 6}`;
  const bottomTab = `${x1 + 6},${yB} ${x1 + 14},${yB + BTAB} ${x2 - 14},${yB + BTAB} ${x2 - 6},${yB}`;

  // ---- Fills, with a millimetre of bleed past the cut lines.
  svg.append(
    el("rect", { x: x0 - 1, y: top - 1, width: W + 1, height: H + 2, fill: FRONT }),
    el("rect", { x: x1, y: top, width: W + 1, height: H + 1, fill: BACK }),
    el("path", { d: flapPath, fill: FLAP_FILL }),
    el("polygon", { points: sideTab, fill: "#ffffff" }),
    el("polygon", { points: bottomTab, fill: "#ffffff" }),
  );

  // ---- Front
  const front = el("g", { "clip-path": clip("front", el("rect", { x: x0 - 1, y: top - 1, width: W + 1, height: H + 2 })) });
  rings(front, x1 + 6, top - 8, 10, 150, 3.2);
  // Bill colors along the bottom, the same six as the bank list.
  const band = 7;
  BILLS.forEach((c, i) => {
    const bx = x0 + (i * W) / BILLS.length;
    front.append(el("rect", { x: i ? bx : bx - 1, y: yB - band, width: W / BILLS.length + (i ? 0 : 1), height: band + 1, fill: c }));
  });
  svg.append(front);

  const m = 8; // inner margin
  svg.append(txt(x0 + m, top + 13, "Maligayang Pasko", { size: 4.2, fill: MUTED }));
  svg.append(txt(x1 - m, top + 13, String(year), { size: 4.2, fill: MUTED, anchor: "end" }));
  svg.append(el("line", { x1: x0 + m, y1: top + 17, x2: x1 - m, y2: top + 17, stroke: INK, "stroke-width": 0.3 }));

  svg.append(txt(x0 + m, top + 66, "For", { size: 6, fill: MUTED }));
  let y = top + 66;
  if (to) {
    const { lines, size } = nameLines(to);
    for (const line of lines) {
      y += size * 1.12;
      const tooLong = widthAt1(line, 700) * size > W - 2 * m;
      svg.append(txt(x0 + m, y, line, { size, weight: 700, length: tooLong ? W - 2 * m : undefined }));
    }
  } else {
    y += 16;
    svg.append(el("line", { x1: x0 + m, y1: y, x2: x1 - m, y2: y, stroke: INK, "stroke-width": 0.35 }));
  }
  const fromSize = Math.min(5.4, fitSize(from, W - 2 * m, 5.4, 400));
  svg.append(txt(x0 + m, y + 11, from, { size: fromSize }));

  if (amount) {
    svg.append(txt(x0 + m, yB - band - 9, amount, { size: 9, weight: 700 }));
  }

  // ---- Back
  const back = el("g", { "clip-path": clip("back", el("rect", { x: x1, y: top, width: W, height: H })) });
  rings(back, x2 + 4, yB + 6, 10, 160, 3.2);
  svg.append(back);
  svg.append(txt(x1 + W / 2, yB - 18, "Planned with Pamasko", { size: 3.4, fill: MUTED, anchor: "middle" }));
  svg.append(txt(x1 + W / 2, yB - 13, "pamasko.acbalaga.dev", { size: 3.4, fill: MUTED, anchor: "middle" }));

  // ---- Flap, drawn upside down so it reads right once folded down.
  const flap = el("g", { "clip-path": clip("flap", el("path", { d: flapPath })) });
  rings(flap, x1 + W / 2, top + 4, 6, 70, 2.6);
  svg.append(flap);
  const sx = x1 + W / 2;
  const sy = top - FLAP + 13;
  const seal = el("g", { transform: `rotate(180 ${sx} ${sy})` });
  seal.append(
    el("circle", { cx: sx, cy: sy, r: 7.5, fill: "#ffffff", stroke: INK, "stroke-width": 0.4 }),
    txt(sx, sy + 2.9, "₱", { size: 8, weight: 700, anchor: "middle" }),
  );
  svg.append(seal);

  // ---- Tab labels
  svg.append(txt(x2 + TAB / 2 + 1.2, top + H / 2, "glue", { size: 3.2, fill: MUTED, anchor: "middle", rotate: 90 }));
  svg.append(txt(x1 + W / 2, yB + 7, "glue", { size: 3.2, fill: MUTED, anchor: "middle" }));

  // ---- Fold lines (dashed), then the cut line (solid) on top.
  const fold = { stroke: LINE, "stroke-width": 0.3, "stroke-dasharray": "2 1.4", fill: "none" };
  svg.append(
    el("line", { x1, y1: top, x2: x1, y2: yB, ...fold }),
    el("line", { x1, y1: top, x2, y2: top, ...fold }),
    el("line", { x1: x2, y1: top + 6, x2, y2: yB - 6, ...fold }),
    el("line", { x1: x1 + 6, y1: yB, x2: x2 - 6, y2: yB, ...fold }),
  );
  const flapCut = `L ${x1} ${top - 24} Q ${x1} ${top - FLAP} ${x1 + 16} ${top - FLAP} L ${x2 - 16} ${top - FLAP} Q ${x2} ${top - FLAP} ${x2} ${top - 24} L ${x2} ${top}`;
  const cut =
    `M ${x0} ${top} L ${x1} ${top} ${flapCut} ` +
    `L ${x2} ${top + 6} L ${x2 + TAB} ${top + 14} L ${x2 + TAB} ${yB - 14} L ${x2} ${yB - 6} L ${x2} ${yB} ` +
    `L ${x2 - 6} ${yB} L ${x2 - 14} ${yB + BTAB} L ${x1 + 14} ${yB + BTAB} L ${x1 + 6} ${yB} L ${x0} ${yB} Z`;
  svg.append(el("path", { d: cut, fill: "none", stroke: INK, "stroke-width": 0.35, "stroke-linejoin": "round" }));

  // ---- Instructions and a scale check
  if (head) {
    svg.append(
      txt(0, 4, "Cut on the solid line. Fold the two tabs under and put glue on them, then fold the back", { size: 3.2 }),
      txt(0, 8.4, "under the front on the middle line. The flap comes down over the front; a sticker keeps it shut.", { size: 3.2 }),
      txt(0, 13.4, SCALE, { size: 3.2, fill: MUTED }),
      el("rect", { x: widthAt1(SCALE, 400) * 3.2 + 2, y: 11.2, width: 50, height: 2, fill: INK }),
    );
  }
  return svg;
}
