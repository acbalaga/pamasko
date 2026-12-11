// Release gate, browser half. Run by .github/workflows/gate.yml; results land in
// test-results/gate/ and scripts/gate-report.mjs turns them into the table in GATE.md.
import { test, expect } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

const OUT = "test-results/gate";
mkdirSync(OUT, { recursive: true });
const record = (info, check, pass, detail) =>
  appendFileSync(`${OUT}/results.jsonl`, JSON.stringify({ project: info.project.name, check, pass, detail }) + "\n");

let messages = [];

test.beforeEach(async ({ page }) => {
  messages = [];
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && messages.push(`${m.type()}: ${m.text()}`));
  page.on("pageerror", (e) => messages.push(`uncaught: ${e}`));
  // A real print dialog would block the test; count calls instead.
  await page.addInitScript(() => {
    window.__printed = 0;
    window.print = () => window.__printed++;
  });
});

async function addKids(page, list) {
  for (const [name, age, tier] of list) {
    await page.getByRole("button", { name: "Add inaanak" }).click();
    const row = page.locator(".kid").last();
    if (name) await row.getByLabel("Name").fill(name);
    if (age) await row.getByLabel("Age").selectOption(age);
    if (tier) await row.getByLabel("How close").selectOption(tier);
  }
}

const FOUR = [
  ["Yosef", "kid", "close"],
  ["Yesha", "baby", "regular"],
  ["Maria Clara Gertrudis de los Santos", "teen", "rare"],
  ["Paolo", "adult", "regular"],
];

test("one full use loop logs no console errors or warnings", async ({ page, context }, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await page.goto("/");
  await page.getByLabel("Total aguinaldo budget").fill("15000");
  await page.getByLabel("Total aguinaldo budget").blur();
  await addKids(page, FOUR);
  await page.locator(".kid").first().getByLabel("Amount").fill("2000");
  await page.getByText("Ninang", { exact: true }).click();
  await page.locator("#buffer").fill("20");
  await page.getByText("Bills to use").click();
  await page.locator(".bill-toggle.b20").click();
  await page.locator(".bill-toggle.b20").click();
  await page.getByRole("button", { name: "Show the teller" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Copy bank list" }).click();
  await page.getByLabel("Your name on the envelopes").fill("Fred");
  await page.getByLabel("Show the amount on the envelopes").check();
  await page.getByRole("button", { name: "Print envelopes" }).click();
  await page.evaluate(() => {
    window.dispatchEvent(new Event("beforeprint"));
    window.dispatchEvent(new Event("afterprint"));
  });
  await page.getByRole("button", { name: "Copy text" }).click();
  const download = page.waitForEvent("download", { timeout: 3000 }).catch(() => null);
  await page.getByRole("button", { name: "Share card" }).click();
  await download;
  await page.getByRole("button", { name: "Remove Paolo" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.reload();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear everything" }).click();
  await expect(page.locator(".kid")).toHaveCount(0);
  await page.waitForTimeout(500);
  record(info, "console", messages.length === 0, messages.slice(0, 10));
  expect(messages).toEqual([]);
});

// Everything inside the page stays on screen, and the parts of an inaanak row don't overlap.
const layout = (page) =>
  page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const name = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : "") + (el.classList.length ? `.${[...el.classList].join(".")}` : "");
    const out = { overflow: document.documentElement.scrollWidth - vw, outside: [], overlaps: [] };
    for (const el of document.querySelectorAll(".slip *")) {
      if (el.closest(".sr-only") || (el.closest("svg") && el.tagName.toLowerCase() !== "svg")) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.right > vw + 0.5 || r.left < -0.5) out.outside.push(`${name(el)} ${Math.round(r.left)}..${Math.round(r.right)}`);
    }
    for (const row of document.querySelectorAll(".kid")) {
      const parts = [...row.children].map((c) => [c, c.getBoundingClientRect()]);
      for (let i = 0; i < parts.length; i++)
        for (let j = i + 1; j < parts.length; j++) {
          const [a, ra] = parts[i];
          const [b, rb] = parts[j];
          const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (w > 1 && h > 1) out.overlaps.push(`${name(a)} / ${name(b)}`);
        }
    }
    out.outside = out.outside.slice(0, 10);
    out.overlaps = [...new Set(out.overlaps)].slice(0, 10);
    return out;
  });

test("layout holds with 0, 1 and 35 inaanak, no sideways scroll", async ({ page }, info) => {
  const shot = (n) => `${OUT}/${info.project.name}-${n}-inaanak.png`;
  const results = {};
  for (const n of [0, 1, 35]) {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    if (n) {
      await page.getByLabel("Total aguinaldo budget").fill(n > 1 ? "250000" : "1000");
      const list = Array.from({ length: n }, (_, i) => [i === 1 ? FOUR[2][0] : "", ["baby", "kid", "gradeschool", "teen", "adult"][i % 5], ["close", "regular", "rare"][i % 3]]);
      await addKids(page, list);
      await expect(page.locator("#bank")).toBeVisible();
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    const l = await layout(page);
    results[n] = l;
    await page.screenshot({ path: shot(n), fullPage: true, scale: "css" });
  }
  const pass = Object.values(results).every((l) => l.overflow <= 0 && !l.outside.length && !l.overlaps.length);
  record(info, "layout-0-1-35", pass, results);
  expect(results, JSON.stringify(results)).toEqual({
    0: { overflow: expect.any(Number), outside: [], overlaps: [] },
    1: { overflow: expect.any(Number), outside: [], overlaps: [] },
    35: { overflow: expect.any(Number), outside: [], overlaps: [] },
  });
  for (const n of [0, 1, 35]) expect(results[n].overflow, `sideways scroll with ${n}`).toBeLessThanOrEqual(0);
});

test("every tap target is at least 44 by 44", async ({ page }, info) => {
  await page.goto("/");
  await page.getByLabel("Total aguinaldo budget").fill("15000");
  await addKids(page, FOUR.slice(0, 2));
  await page.getByRole("button", { name: "Remove Yesha" }).click(); // shows Undo
  for (const d of await page.locator("details").all()) await d.evaluate((el) => (el.open = true));
  const small = async () =>
    page.evaluate(() => {
      const sel = 'a[href], button, summary, select, input:not([type="radio"]):not([type="checkbox"]), label:has(> input[type="radio"]), label:has(> input[type="checkbox"])';
      const out = [];
      for (const el of document.querySelectorAll(sel)) {
        if (el.closest("#labels")) continue;
        if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true })) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.width < 44 || r.height < 44) {
          const label = (el.getAttribute("aria-label") || el.textContent || el.id || el.className).trim().replace(/\s+/g, " ").slice(0, 30);
          out.push(`${el.tagName.toLowerCase()} "${label}" ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
        }
      }
      return out;
    });
  const main = await small();
  await page.getByRole("button", { name: "Show the teller" }).click();
  const teller = await small();
  const all = [...main, ...teller];
  record(info, "tap-targets", all.length === 0, all);
  expect(all).toEqual([]);
});

test('no "Ninong Mode" in the title, meta tags or page text', async ({ page }, info) => {
  await page.goto("/");
  const found = [];
  for (const role of ["Ninong", "Ninang"]) {
    await page.getByText(role, { exact: true }).click();
    const text = await page.evaluate(() =>
      [document.title, ...[...document.querySelectorAll("meta[content]")].map((m) => m.content), document.body.innerText, ...[...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label"))].join("\n"),
    );
    for (const m of text.matchAll(/(ninong|ninang)\s+mode/gi)) found.push(m[0]);
    expect(await page.title()).toBe("Pamasko: aguinaldo planner");
  }
  const og = await page.locator('meta[property="og:image"]').count();
  record(info, "name", found.length === 0, { found, ogImage: og ? "present" : "none" });
  expect(found).toEqual([]);
});

test("peso amounts all read like ₱1,234", async ({ page }, info) => {
  await page.goto("/");
  await page.getByLabel("Total aguinaldo budget").fill("123456");
  await page.getByLabel("Total aguinaldo budget").blur();
  await addKids(page, FOUR);
  await page.locator(".kid").first().getByLabel("Amount").fill("12000");
  await page.locator(".kid").first().getByLabel("Amount").blur();
  await page.getByLabel("Show the amount on the envelopes").check();
  const { text, values } = await page.evaluate(() => ({
    text: [document.body.innerText, document.querySelector("#env-preview").textContent].join("\n"),
    values: [...document.querySelectorAll("#budget, .k-amt")].map((i) => i.value).filter(Boolean),
  }));
  const amounts = [...text.matchAll(/₱\s*[\d][\d,.]*/g)].map((m) => m[0].replace(/[.,]$/, ""));
  const bad = [
    ...amounts.filter((a) => !/^₱\d{1,3}(,\d{3})*$/.test(a)),
    ...values.filter((v) => !/^\d{1,3}(,\d{3})*$/.test(v)),
    ...[...text.matchAll(/\b(PHP|Php)\s?\d/g)].map((m) => m[0]),
  ];
  record(info, "peso-format", bad.length === 0 && amounts.length > 10, { checked: amounts.length + values.length, bad });
  expect(bad).toEqual([]);
  expect(amounts.length).toBeGreaterThan(10);
});

test("envelopes print to PDF at A4 and US Letter, 100% scale", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium-390x844", "PDF printing is Chromium-only in Playwright; one run is enough");
  await page.goto("/");
  await page.getByLabel("Total aguinaldo budget").fill("15000");
  await addKids(page, FOUR);
  await page.getByLabel("Your name on the envelopes").fill("Fred");
  await page.getByRole("button", { name: "Print envelopes" }).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".sheet")).toHaveCount(5);
  const mm = await page.evaluate(() => {
    const r = document.querySelector(".sheet svg").getBoundingClientRect();
    const px = 96 / 25.4;
    return { w: +(r.width / px).toFixed(2), h: +(r.height / px).toFixed(2) };
  });
  for (const format of ["A4", "Letter"]) {
    await page.pdf({ format, path: `${OUT}/envelopes-${format}.pdf` });
  }
  await page.getByLabel("Show the amount on the envelopes").check();
  await page.getByRole("button", { name: "Print envelopes" }).click();
  await page.pdf({ format: "A4", path: `${OUT}/envelopes-A4-with-amounts.pdf` });
  record(info, "print-dom", Math.abs(mm.w - 194) < 0.5 && Math.abs(mm.h - 258) < 0.5, mm);
});
