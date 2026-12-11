// The share card: counts only. It never receives names or peso amounts.
import { shareLine } from "./plan.js";

export const SITE = "pamasko.acbalaga.dev";

const INK = "#1e2a44";
const MUTED = "#56627a";
const PAPER = "#eef3ea";
const LINE = "rgba(30, 42, 68, 0.07)";
const BILLS = [
  ["#2f6dad", "1000"],
  ["#e0b12e", "500"],
  ["#3f8f5b", "200"],
  ["#7d5ba6", "100"],
  ["#c63f3a", "50"],
  ["#e2832f", "20"],
];
const FONT = '"Atkinson Hyperlegible Next", system-ui, sans-serif';

export function shareText(d) {
  return `${d.kids} inaanak, ${d.bills} fresh bills, ${d.envelopes} envelopes. Planned with ${d.role} Mode: https://${SITE}`;
}

export async function drawCard(canvas, d) {
  try {
    await Promise.all([
      document.fonts.load(`700 100px "Atkinson Hyperlegible Next"`),
      document.fonts.load(`400 50px "Atkinson Hyperlegible Next"`),
    ]);
  } catch {
    /* fall back to system fonts */
  }
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Guilloche-style rosette, like the security print on a bank slip.
  ctx.save();
  ctx.translate(W - 120, 260);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  for (let i = 0; i < 36; i++) {
    ctx.rotate(Math.PI / 36);
    ctx.beginPath();
    ctx.ellipse(0, 0, 360, 120, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 60px ${FONT}`;
  ctx.fillText(`${d.role} Mode`, 90, 150);

  if (!d.ready) {
    ctx.fillStyle = MUTED;
    ctx.font = `400 52px ${FONT}`;
    wrap(ctx, "Your card shows up here once the bank list adds up.", 90, 520, W - 180, 68);
    drawBills(ctx, H);
    footer(ctx, W, H);
    return;
  }

  ctx.font = `700 380px ${FONT}`;
  ctx.fillText(String(d.kids), 78, 560);
  ctx.font = `700 76px ${FONT}`;
  ctx.fillText("inaanak", 90, 660);

  ctx.font = `400 60px ${FONT}`;
  ctx.fillText(`${d.bills} fresh ${d.bills === 1 ? "bill" : "bills"}`, 90, 790);
  ctx.fillText(`${d.envelopes} ${d.envelopes === 1 ? "envelope" : "envelopes"}`, 90, 870);

  ctx.fillStyle = MUTED;
  ctx.font = `400 46px ${FONT}`;
  ctx.fillText(shareLine(d.kids), 90, 970);

  drawBills(ctx, H);
  footer(ctx, W, H);
}

function drawBills(ctx, H) {
  // A fanned hand of bills, one of each colour. Decorative: it says nothing about amounts.
  ctx.save();
  ctx.translate(120, H - 150);
  BILLS.forEach(([color], i) => {
    ctx.save();
    ctx.rotate((-14 + i * 6) * (Math.PI / 180));
    ctx.fillStyle = color;
    roundRect(ctx, 0, -150, 300, 130, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    roundRect(ctx, 12, -138, 276, 106, 6);
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

function footer(ctx, W, H) {
  ctx.fillStyle = INK;
  ctx.font = `700 40px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(SITE, W - 90, H - 90);
  ctx.textAlign = "left";
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx, text, x, y, max, lh) {
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > max && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}
