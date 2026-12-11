// Pure planning logic: no DOM, no storage. Imported by the page and by the tests.

export const DENOMS = [20, 50, 100, 200, 500, 1000];
export const DEFAULT_BILLS = { 20: false, 50: true, 100: true, 200: false, 500: true, 1000: true };

export const AGES = {
  baby: { weight: 0.6, little: true },
  kid: { weight: 0.8, little: true },
  gradeschool: { weight: 1, little: false },
  teen: { weight: 1.25, little: false },
  adult: { weight: 0.6, little: false },
};

export const TIERS = {
  close: 1.5,
  regular: 1,
  rare: 0.6,
};

// Pesos with comma groups, the same on every phone: 1234 -> "1,234".
// Written out instead of toLocaleString, which depends on the browser's locale data.
export const group = (n) => {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? "-" : "") + String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};
export const peso = (n) => "₱" + group(n);

export const LIMITS = { budget: 1_000_000, kids: 60, name: 40, bufferPct: 50 };

export function weightOf(kid) {
  return (AGES[kid.age]?.weight ?? 1) * (TIERS[kid.tier] ?? 1);
}

/** Bills that are switched on, smallest first. */
export function enabledBills(bills) {
  return DENOMS.filter((d) => bills[d]);
}

/**
 * Fewest bills that add up to `amount` exactly, using only `allowed` denominations.
 * Returns { denom: count } or null when it cannot be made.
 */
export function breakdown(amount, allowed) {
  if (amount === 0) return {};
  if (amount < 0 || allowed.length === 0) return null;
  const g = allowed.reduce(gcd);
  if (amount % g !== 0) return null;
  const n = amount / g;
  const coins = allowed.map((d) => d / g);
  const best = new Int32Array(n + 1).fill(-1);
  const pick = new Int32Array(n + 1);
  best[0] = 0;
  for (let v = 1; v <= n; v++) {
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (c <= v && best[v - c] >= 0 && (best[v] < 0 || best[v - c] + 1 < best[v])) {
        best[v] = best[v - c] + 1;
        pick[v] = i;
      }
    }
  }
  if (best[n] < 0) return null;
  const out = {};
  for (let v = n; v > 0; v -= coins[pick[v]]) {
    const d = allowed[pick[v]];
    out[d] = (out[d] ?? 0) + 1;
  }
  return out;
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

/** Bills for one envelope, honouring the "thicker for little ones" rule. */
export function envelopeBills(amount, age, on, thick) {
  if (thick && AGES[age]?.little && amount <= 1000) {
    const small = on.filter((d) => d <= 100);
    const b = small.length ? breakdown(amount, small) : null;
    if (b) return b;
  }
  return breakdown(amount, on);
}

/** Reserve bills: small ones, since surprise inaanak are rarely teenagers. */
export function reserveBills(amount, on) {
  const small = on.filter((d) => d <= 100);
  const pool = small.length ? small : on.slice(0, 1);
  return breakdown(amount, pool) ?? {};
}

export function countBills(b) {
  return Object.values(b).reduce((s, n) => s + n, 0);
}

function addBills(into, b) {
  for (const [d, n] of Object.entries(b)) into[d] = (into[d] ?? 0) + n;
}

/**
 * Build the plan.
 * state: { budget, bufferPct, bills, thick, kids: [{ id, age, tier, fixed }] }
 * Returns { ok, error?, step, reserve, leftover, rows, totals, billCount, envelopes }.
 * Invariant when ok: sum(rows.amount) + reserve + leftover === budget.
 */
export function plan(state) {
  const on = enabledBills(state.bills);
  const budget = clampInt(state.budget, 0, LIMITS.budget);
  const kids = state.kids.slice(0, LIMITS.kids);
  const base = { ok: false, step: on[0] ?? 0, reserve: 0, leftover: budget, rows: [], totals: {}, billCount: 0, envelopes: 0 };

  if (on.length === 0) return { ...base, error: "no-bills" };
  if (budget <= 0) return { ...base, error: "no-budget" };
  if (kids.length === 0) return { ...base, error: "no-kids" };

  const step = on[0];
  const pct = clampInt(state.bufferPct, 0, LIMITS.bufferPct);
  let reserve = floorTo(Math.floor((budget * pct) / 100), step);
  let spendable = budget - reserve;

  const fixed = kids.filter((k) => Number.isFinite(k.fixed) && k.fixed !== null);
  const flex = kids.filter((k) => !fixed.includes(k));

  // Fixed amounts must be payable in the bills that are on.
  for (const k of fixed) {
    if (k.fixed <= 0 || k.fixed % step !== 0) return { ...base, step, error: "fixed-step", kidId: k.id };
  }
  const fixedSum = fixed.reduce((s, k) => s + k.fixed, 0);
  let rest = spendable - fixedSum;
  if (rest < flex.length * step) {
    return { ...base, step, error: "over", short: flex.length * step - rest };
  }

  const amounts = new Map(fixed.map((k) => [k.id, k.fixed]));
  if (flex.length) {
    // Everyone gets one smallest bill, then the rest goes by weight.
    const pool = rest - flex.length * step;
    const W = flex.reduce((s, k) => s + weightOf(k), 0);
    const raw = flex.map((k) => (pool * weightOf(k)) / W);
    const got = raw.map((r) => floorTo(Math.floor(r), step));
    let left = pool - got.reduce((s, a) => s + a, 0);
    const order = raw
      .map((r, i) => ({ i, rem: r - got[i] }))
      .sort((a, b) => b.rem - a.rem || a.i - b.i);
    for (let j = 0; left >= step && j < order.length; j++) {
      got[order[j].i] += step;
      left -= step;
    }
    flex.forEach((k, i) => amounts.set(k.id, step + got[i]));
    rest = left;
  }
  const leftover = rest;

  const totals = {};
  const rows = kids.map((k) => {
    const amount = amounts.get(k.id);
    const bills = envelopeBills(amount, k.age, on, state.thick);
    addBills(totals, bills);
    return { id: k.id, amount, bills, fixed: fixed.includes(k) };
  });
  const rBills = reserveBills(reserve, on);
  addBills(totals, rBills);

  const spares = reserve > 0 ? Math.max(1, Math.min(5, Math.round(kids.length * 0.2))) : 0;
  return {
    ok: true,
    step,
    reserve,
    reserveBills: rBills,
    leftover,
    rows,
    totals,
    billCount: countBills(totals),
    envelopes: kids.length + spares,
  };
}

export function floorTo(n, step) {
  return Math.floor(n / step) * step;
}

export function clampInt(v, lo, hi) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
}

export function shareLine(count) {
  if (count <= 3) return "Manageable.";
  if (count <= 9) return "Still manageable, technically.";
  if (count <= 19) return "This is now a logistics operation.";
  return "Godparent at scale.";
}
