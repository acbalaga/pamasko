import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, breakdown, envelopeBills, DEFAULT_BILLS, DENOMS, AGES, TIERS, shareLine } from "../public/plan.js";

const sum = (b) => Object.entries(b).reduce((s, [d, n]) => s + Number(d) * n, 0);
const kid = (id, age = "gradeschool", tier = "regular", fixed = null) => ({ id, age, tier, fixed });

test("breakdown uses fewest bills and is exact", () => {
  assert.deepEqual(breakdown(1650, [50, 100, 500, 1000]), { 1000: 1, 500: 1, 100: 1, 50: 1 });
  assert.deepEqual(breakdown(60, [20, 50]), { 20: 3 });
  assert.equal(breakdown(70, [50, 100]), null);
  assert.deepEqual(breakdown(0, [50]), {});
});

test("little ones get thicker envelopes", () => {
  assert.deepEqual(envelopeBills(500, "kid", [50, 100, 500, 1000], true), { 100: 5 });
  assert.deepEqual(envelopeBills(500, "teen", [50, 100, 500, 1000], true), { 500: 1 });
  assert.deepEqual(envelopeBills(500, "kid", [50, 100, 500, 1000], false), { 500: 1 });
  assert.deepEqual(envelopeBills(1500, "kid", [50, 100, 500, 1000], true), { 1000: 1, 500: 1 });
});

test("a simple plan adds up and follows the weights", () => {
  const p = plan({
    budget: 10000, bufferPct: 10, bills: DEFAULT_BILLS, thick: true,
    kids: [kid("a", "teen", "close"), kid("b", "baby", "rare"), kid("c")],
  });
  assert.ok(p.ok);
  assert.equal(p.reserve, 1000);
  const amt = Object.fromEntries(p.rows.map((r) => [r.id, r.amount]));
  assert.ok(amt.a > amt.c && amt.c > amt.b);
  assert.equal(amt.a + amt.b + amt.c + p.reserve + p.leftover, 10000);
  assert.equal(shareLine(3), "Manageable.");
});

test("fixed amounts come out first", () => {
  const p = plan({
    budget: 3000, bufferPct: 0, bills: DEFAULT_BILLS, thick: false,
    kids: [kid("a", "teen", "close", 2000), kid("b"), kid("c")],
  });
  assert.ok(p.ok);
  assert.equal(p.rows[0].amount, 2000);
  assert.equal(p.rows[1].amount + p.rows[2].amount + p.leftover, 1000);
});

test("errors are specific", () => {
  const base = { budget: 1000, bufferPct: 0, bills: DEFAULT_BILLS, thick: true };
  assert.equal(plan({ ...base, kids: [] }).error, "no-kids");
  assert.equal(plan({ ...base, budget: 0, kids: [kid("a")] }).error, "no-budget");
  assert.equal(plan({ ...base, bills: {}, kids: [kid("a")] }).error, "no-bills");
  assert.equal(plan({ ...base, kids: [kid("a", "teen", "close", 75)] }).error, "fixed-step");
  const over = plan({ ...base, kids: Array.from({ length: 21 }, (_, i) => kid(String(i))) });
  assert.equal(over.error, "over");
  assert.equal(over.short, 50);
});

// Seeded property test: for random inputs, the money always adds up and every envelope is payable.
test("random plans always add up and are payable", () => {
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const ages = Object.keys(AGES), tiers = Object.keys(TIERS);
  for (let t = 0; t < 2000; t++) {
    const bills = Object.fromEntries(DENOMS.map((d) => [d, rnd() < 0.6]));
    const n = 1 + Math.floor(rnd() * 30);
    const kids = Array.from({ length: n }, (_, i) =>
      kid(String(i), ages[Math.floor(rnd() * ages.length)], tiers[Math.floor(rnd() * tiers.length)]));
    const state = { budget: Math.floor(rnd() * 60000), bufferPct: Math.floor(rnd() * 51), bills, thick: rnd() < 0.5, kids };
    const p = plan(state);
    if (!p.ok) continue;
    const env = p.rows.reduce((a, r) => a + r.amount, 0);
    assert.equal(env + p.reserve + p.leftover, state.budget, `trial ${t}`);
    assert.ok(p.leftover >= 0 && p.leftover < p.step, `leftover trial ${t}`);
    for (const r of p.rows) {
      assert.ok(r.bills, `payable trial ${t}`);
      assert.equal(sum(r.bills), r.amount);
      assert.ok(r.amount >= p.step);
      for (const d of Object.keys(r.bills)) assert.ok(bills[d], `bill on trial ${t}`);
    }
    assert.equal(sum(p.reserveBills), p.reserve, `reserve trial ${t}`);
    assert.equal(sum(p.totals), env + p.reserve);
  }
});
