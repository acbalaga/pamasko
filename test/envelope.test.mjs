import { test } from "node:test";
import assert from "node:assert/strict";
import { W, H, INNER } from "../public/envelope.js";

// Philippine bills, paper (NGC) and polymer, are all 160 x 66 mm.
const BILL = { w: 66, h: 160 };

test("a bill fits inside the envelope flat, with room for a stack", () => {
  assert.ok(INNER.w - BILL.w >= 10, `width spare ${INNER.w - BILL.w} mm`);
  assert.ok(INNER.h - BILL.h >= 15, `height spare ${INNER.h - BILL.h} mm`);
});

test("a bill still fits if the page prints at 90% by mistake", () => {
  assert.ok(INNER.w * 0.9 >= BILL.w + 2);
  assert.ok(INNER.h * 0.9 >= BILL.h + 2);
});

test("the flat envelope fits A4 and Letter inside 6 mm margins", () => {
  const page = { w: 2 * W + 12 + 2, h: 16 + 40 + H + 10 + 2 };
  for (const [name, pw, ph] of [["A4", 210, 297], ["Letter", 215.9, 279.4]]) {
    assert.ok(page.w <= pw - 12, `${name} width`);
    assert.ok(page.h <= ph - 12, `${name} height`);
  }
});
