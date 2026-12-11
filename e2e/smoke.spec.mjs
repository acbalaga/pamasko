import { test, expect } from "@playwright/test";

const shots = (name, info) => `test-results/screens/${info.project.name}-${name}.png`;

let problems = [];

test.beforeEach(async ({ page }) => {
  problems = [];
  // Any console error, CSP violations included, fails the test.
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(String(e)));
  // window.print opens a dialog in a real browser; count calls instead.
  await page.addInitScript(() => {
    window.__printed = 0;
    window.print = () => window.__printed++;
  });
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

async function fillPlan(page) {
  await page.goto("/");
  await page.getByLabel("Total aguinaldo budget").fill("15000");
  const kids = [
    ["Yosef", "kid", "close"],
    ["Yesha", "baby", "regular"],
    ["Bea", "teen", "rare"],
    ["Paolo", "adult", "regular"],
  ];
  for (const [name, age, tier] of kids) {
    await page.getByRole("button", { name: "Add inaanak" }).click();
    const row = page.locator(".kid").last();
    await row.getByLabel("Name").fill(name);
    await row.getByLabel("Age").selectOption(age);
    await row.getByLabel("How close").selectOption(tier);
  }
}

test("plans a split and a bank list that add up", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.locator("#plan-msg")).toHaveText("Enter a budget to see the bank list.");
  await page.screenshot({ path: shots("empty", info), fullPage: true });

  await fillPlan(page);
  await expect(page.locator("#bank")).toBeVisible();
  await expect(page.locator(".stack-row").first()).toBeVisible();
  await expect(page.locator("#bank-total")).toContainText("₱15,000 in all");
  await expect(page.locator(".env")).toHaveCount(5); // four inaanak and the reserve

  // Nothing widens the screen.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await page.screenshot({ path: shots("planned", info), fullPage: true });
});

test("keeps the plan after a reload and clears it on request", async ({ page }) => {
  await fillPlan(page);
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator(".kid")).toHaveCount(4);
  await expect(page.locator(".kid").first().getByLabel("Name")).toHaveValue("Yosef");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear everything" }).click();
  await expect(page.locator(".kid")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".kid")).toHaveCount(0);
});

test("a fixed amount that the bills cannot make is flagged", async ({ page }) => {
  await fillPlan(page);
  const amt = page.locator(".kid").first().getByLabel("Amount");
  await amt.fill("75");
  await expect(page.locator("#plan-msg")).toContainText("Yosef's amount can't be paid");
  await expect(amt).toHaveAttribute("aria-invalid", "true");
  await amt.fill("2000");
  await expect(page.locator(".env").first()).toContainText("₱2,000");
});

test("envelopes print one per page with names and no amounts by default", async ({ page }, info) => {
  await fillPlan(page);
  await page.getByLabel("Your name on the envelopes").fill("Fred");
  await expect(page.locator("#env-preview")).toContainText("Yosef");
  await page.getByRole("button", { name: "Print envelopes" }).click();
  expect(await page.evaluate(() => window.__printed)).toBe(1);
  await page.emulateMedia({ media: "print" });
  // 4 inaanak plus 1 spare for the reserve.
  const sheets = page.locator(".sheet");
  await expect(sheets).toHaveCount(5);
  await expect(sheets.first()).toContainText("Yosef");
  await expect(sheets.first()).toContainText("From Ninong Fred");
  await expect(sheets.first()).not.toContainText(/₱\d/);
  await expect(sheets.last()).not.toContainText(/Yosef|Yesha|Bea|Paolo/);
  await page.screenshot({ path: shots("envelopes", info), fullPage: true });
  for (const format of ["A4", "Letter"]) {
    const pdf = await page.pdf({ format, path: `test-results/screens/${info.project.name}-envelopes-${format}.pdf` });
    const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
    expect(pages, `${format} pages`).toBe(5);
  }
});

test("the amount shows on the envelope only when switched on", async ({ page }) => {
  await fillPlan(page);
  await expect(page.locator("#env-preview")).not.toContainText(/₱\d/);
  await page.getByLabel("Show the amount on the envelopes").check();
  await expect(page.locator("#env-preview")).toContainText(/₱\d/);
});

test("the share card has no names or amounts in its text", async ({ page, context }, info) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await fillPlan(page);
  await page.getByRole("button", { name: "Copy text" }).click();
  const text = await page.locator("#share-msg").textContent();
  const copied = text?.startsWith("Copied") ? await page.evaluate(() => navigator.clipboard.readText()).catch(() => "") : text;
  expect(copied ?? "").not.toMatch(/Yosef|Yesha|Bea|Paolo|₱/);
  await page.locator("#card").screenshot({ path: shots("card", info) });
});

test("the teller view lists only bills, big", async ({ page }, info) => {
  await fillPlan(page);
  await page.getByRole("button", { name: "Show the teller" }).click();
  const view = page.getByRole("dialog");
  await expect(view).toBeVisible();
  await expect(view).not.toContainText(/Yosef|Yesha|Bea|Paolo/);
  await expect(view.locator(".teller-total")).toContainText("₱15,000 in all");
  await page.screenshot({ path: shots("teller", info) });
  await page.keyboard.press("Escape");
  await expect(view).toBeHidden();
});

test("a removed inaanak can be brought back", async ({ page }) => {
  await fillPlan(page);
  await page.getByRole("button", { name: "Remove Bea" }).click();
  await expect(page.locator(".kid")).toHaveCount(3);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".kid")).toHaveCount(4);
  await expect(page.locator(".kid").nth(2).getByLabel("Name")).toHaveValue("Bea");
});

test("the browser's own Print gives envelopes, not a blank page", async ({ page }) => {
  await fillPlan(page);
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".sheet")).toHaveCount(5);
});

test("the page is called Pamasko, whichever role is picked", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Pamasko: aguinaldo planner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pamasko");
  await page.getByText("Ninang", { exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pamasko");
  await expect(page.locator("body")).not.toContainText(/Ninong Mode|Ninang Mode/);
});
