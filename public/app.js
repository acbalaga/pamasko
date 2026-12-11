import { plan, DENOMS, DEFAULT_BILLS, LIMITS, clampInt, countBills } from "./plan.js";
import { drawCard, shareText } from "./card.js";
import { envelopeSVG } from "./envelope.js";

const KEY = "ninong-mode:v1";
const $ = (s) => document.querySelector(s);
const peso = (n) => "₱" + Math.round(n).toLocaleString("en-PH");
const digits = (s) => String(s).replace(/[^\d]/g, "");

const fresh = () => ({
  role: "ninong",
  budget: 0,
  bufferPct: 10,
  bills: { ...DEFAULT_BILLS },
  thick: true,
  from: "",
  showAmt: false,
  kids: [],
});

let state = load();
let nextId = state.kids.reduce((m, k) => Math.max(m, Number(k.id) || 0), 0) + 1;
let current = null;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const s = JSON.parse(raw);
    const base = fresh();
    return {
      role: s.role === "ninang" ? "ninang" : "ninong",
      budget: clampInt(s.budget, 0, LIMITS.budget),
      bufferPct: clampInt(s.bufferPct ?? 10, 0, LIMITS.bufferPct),
      bills: Object.fromEntries(DENOMS.map((d) => [d, Boolean(s.bills?.[d] ?? base.bills[d])])),
      thick: s.thick !== false,
      from: String(s.from ?? "").slice(0, LIMITS.name),
      showAmt: Boolean(s.showAmt),
      kids: (Array.isArray(s.kids) ? s.kids : []).slice(0, LIMITS.kids).map((k, i) => ({
        id: String(k.id ?? i + 1),
        name: String(k.name ?? "").slice(0, LIMITS.name),
        age: ["baby", "kid", "gradeschool", "teen", "adult"].includes(k.age) ? k.age : "gradeschool",
        tier: ["close", "regular", "rare"].includes(k.tier) ? k.tier : "regular",
        fixed: Number.isFinite(k.fixed) && k.fixed > 0 ? clampInt(k.fixed, 0, LIMITS.budget) : null,
      })),
    };
  } catch {
    return fresh();
  }
}

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Private mode or storage off: the plan still works, it just won't survive a reload.
      $("#privacy").textContent = "This browser isn't saving, so the plan resets when you close the page. Nothing is sent anywhere.";
    }
  }, 250);
}

const roleWord = () => (state.role === "ninang" ? "Ninang" : "Ninong");
const nameOf = (k, i) => k.name.trim() || `Inaanak ${i + 1}`;

// ---------- Inaanak list (rebuilt only on add, remove and load, so typing keeps focus)

function renderKids() {
  const list = $("#kids");
  list.replaceChildren();
  const tpl = $("#kid-tpl");
  state.kids.forEach((k, i) => {
    const li = tpl.content.firstElementChild.cloneNode(true);
    li.dataset.id = k.id;
    const name = li.querySelector(".k-name");
    name.value = k.name;
    name.placeholder = `Inaanak ${i + 1}`;
    name.setAttribute("aria-label", `Name of inaanak ${i + 1}`);
    li.querySelector(".k-age").value = k.age;
    li.querySelector(".k-tier").value = k.tier;
    li.querySelector(".k-amt").value = k.fixed ? k.fixed.toLocaleString("en-PH") : "";
    labelRow(li, k, i);
    list.append(li);
  });
  $("#kids-empty").hidden = state.kids.length > 0;
  const full = state.kids.length >= LIMITS.kids;
  $("#add-kid").disabled = full;
  $("#kids-max").hidden = !full;
}

// Each row's controls say whose they are, so a screen reader doesn't hear "Age, Age, Age".
function labelRow(li, k, i) {
  const who = nameOf(k, i);
  li.querySelector(".k-age").setAttribute("aria-label", `Age of ${who}`);
  li.querySelector(".k-tier").setAttribute("aria-label", `How close you are to ${who}`);
  li.querySelector(".k-del").setAttribute("aria-label", `Remove ${who}`);
}

function addKid() {
  if (state.kids.length >= LIMITS.kids) return;
  state.kids.push({ id: String(nextId++), name: "", age: "gradeschool", tier: "regular", fixed: null });
  renderKids();
  update();
  $("#kids").lastElementChild?.querySelector(".k-name").focus();
}

function onKidInput(e) {
  const li = e.target.closest(".kid");
  if (!li) return;
  const k = state.kids.find((x) => x.id === li.dataset.id);
  if (!k) return;
  const t = e.target;
  if (t.classList.contains("k-name")) {
    k.name = t.value.slice(0, LIMITS.name);
    labelRow(li, k, state.kids.indexOf(k));
  }
  else if (t.classList.contains("k-age")) k.age = t.value;
  else if (t.classList.contains("k-tier")) k.tier = t.value;
  else if (t.classList.contains("k-amt")) {
    const d = digits(t.value);
    k.fixed = d ? clampInt(d, 0, LIMITS.budget) : null;
    if (e.type === "change" && k.fixed) t.value = k.fixed.toLocaleString("en-PH");
  }
  update();
}

function onKidClick(e) {
  const del = e.target.closest(".k-del");
  if (!del) return;
  const li = del.closest(".kid");
  const idx = state.kids.findIndex((x) => x.id === li.dataset.id);
  if (idx < 0) return;
  const [gone] = state.kids.splice(idx, 1);
  renderKids();
  update();
  const items = $("#kids").children;
  (items[Math.min(idx, items.length - 1)]?.querySelector(".k-name") ?? $("#add-kid")).focus();
  offerUndo(gone, idx);
}

let undoTimer = 0;
function offerUndo(kid, idx) {
  const box = $("#undo");
  clearTimeout(undoTimer);
  const text = document.createElement("span");
  text.textContent = `Removed ${kid.name.trim() || "an inaanak"}.`;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "link-btn";
  btn.textContent = "Undo";
  btn.addEventListener("click", () => {
    if (state.kids.length >= LIMITS.kids) return;
    state.kids.splice(Math.min(idx, state.kids.length), 0, kid);
    box.replaceChildren();
    renderKids();
    update();
    $("#kids").children[Math.min(idx, state.kids.length - 1)]?.querySelector(".k-name").focus();
  });
  box.replaceChildren(text, " ", btn);
  undoTimer = setTimeout(() => box.replaceChildren(), 8000);
}

function onKidKey(e) {
  if (e.key !== "Enter" || !e.target.classList.contains("k-name")) return;
  e.preventDefault();
  const li = e.target.closest(".kid");
  const next = li.nextElementSibling;
  if (next) next.querySelector(".k-name").focus();
  else addKid();
}

// ---------- Everything that follows from the plan

let settleTimer = 0;
function update({ settle = false } = {}) {
  current = plan(state);
  const p = current;
  document.title = `${roleWord()} Mode: aguinaldo planner`;
  $("#role-word").textContent = roleWord();

  const reserve = p.ok ? p.reserve : Math.floor((state.budget * state.bufferPct) / 100);
  $("#buffer-out").textContent = `${state.bufferPct}% (${peso(reserve)})`;

  // Amount fields: auto amounts show as the placeholder; fixed ones show what was typed.
  const byId = new Map(p.rows.map((r) => [r.id, r]));
  for (const li of $("#kids").children) {
    const input = li.querySelector(".k-amt");
    const r = byId.get(li.dataset.id);
    const k = state.kids.find((x) => x.id === li.dataset.id);
    const i = state.kids.indexOf(k);
    const auto = r && !k.fixed ? r.amount.toLocaleString("en-PH") : "";
    input.placeholder = auto ? `${auto} (auto)` : "Auto";
    input.setAttribute("aria-label", auto ? `Amount for ${nameOf(k, i)}, auto ₱${auto}` : `Amount for ${nameOf(k, i)}`);
    const bad = p.error === "fixed-step" && p.kidId === li.dataset.id;
    input.setAttribute("aria-invalid", String(bad));
    li.classList.toggle("is-fixed", Boolean(k.fixed));
  }

  // While the budget is being typed, wait for a pause before redrawing the
  // results, so "short by" doesn't flash on every digit.
  clearTimeout(settleTimer);
  if (settle) settleTimer = setTimeout(() => renderResults(current), 450);
  else renderResults(p);
  renderToggles();
  save();
}

function renderResults(p) {
  const short = p.error === "over";
  $("#budget").setAttribute("aria-invalid", String(short));
  $("#budget-short").hidden = !short;
  $("#budget-short").textContent = short ? `Short by ${peso(p.short ?? 0)} for this plan.` : "";
  renderMessage(p);
  renderBank(p);
  renderEnvelopes(p);
  renderEnvPreview(p);
  renderPeek(p);
  const d = cardData();
  $("#card").setAttribute("aria-label", d.ready ? `Share card: ${d.kids} inaanak, ${d.bills} fresh bills, ${d.envelopes} envelopes` : "Share card, not ready yet");
  drawCard($("#card"), d).catch(() => {});
}

function renderMessage(p) {
  const msg = $("#plan-msg");
  const kidName = (id) => {
    const i = state.kids.findIndex((k) => k.id === id);
    return i < 0 ? "One inaanak" : nameOf(state.kids[i], i);
  };
  const text = {
    "no-budget": "Enter a budget to see the bank list.",
    "no-kids": "Add at least one inaanak to see the bank list.",
    "no-bills": "Switch on at least one bill size under Bills to use.",
    "fixed-step": `${kidName(p.kidId)}'s amount can't be paid in the bills you chose. Use a multiple of ${peso(p.step)}.`,
    over: `The budget is short by ${peso(p.short ?? 0)}. Raise it, lower the reserve or the fixed amounts, or switch on a smaller bill.`,
  }[p.error];
  msg.textContent = p.ok ? "" : text ?? "";
  msg.hidden = p.ok;
}

function renderBank(p) {
  $("#bank").hidden = !p.ok;
  if (!p.ok) return;
  const ul = $("#stacks");
  ul.replaceChildren();
  for (const d of [...DENOMS].reverse()) {
    const n = p.totals[d];
    if (!n) continue;
    const li = document.createElement("li");
    li.className = "stack-row";
    const stack = document.createElement("span");
    stack.className = "stack";
    stack.setAttribute("aria-hidden", "true");
    // Stack height grows with the count: 1, 2, 3, then 4 for up to 9 and 5 for 10 or more.
    const shown = n <= 3 ? n : n < 10 ? 4 : 5;
    for (let i = 0; i < shown; i++) {
      const bill = document.createElement("span");
      bill.className = `bill b${d}`;
      bill.style.setProperty("--i", i);
      if (i === shown - 1) bill.textContent = d.toLocaleString("en-PH");
      stack.append(bill);
    }
    const label = document.createElement("span");
    label.className = "stack-label";
    label.textContent = `${n} × ${peso(d)}`;
    const sub = document.createElement("span");
    sub.className = "stack-sub";
    sub.textContent = peso(n * d);
    li.append(stack, label, sub);
    ul.append(li);
  }
  const total = totalOf(p);
  $("#bank-total").textContent = `${p.billCount} fresh bills, ${peso(total)} in all. ${p.reserve ? `${peso(p.reserve)} of it is the reserve, in small bills.` : ""}`.trim();
  $("#leftover").textContent = p.leftover
    ? `${peso(p.leftover)} doesn't make a whole bill, so it stays in your wallet.`
    : "";
  $("#leftover").hidden = !p.leftover;
}

function billText(b) {
  return Object.entries(b)
    .sort((a, z) => z[0] - a[0])
    .map(([d, n]) => `${n} × ${peso(d)}`)
    .join(", ");
}

function renderEnvelopes(p) {
  const ul = $("#envelopes");
  ul.replaceChildren();
  if (!p.ok) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Envelopes show up once the bank list adds up.";
    ul.append(li);
    return;
  }
  p.rows.forEach((r, i) => {
    const li = document.createElement("li");
    li.className = "env";
    const who = document.createElement("span");
    who.className = "env-who";
    who.textContent = nameOf(state.kids[i], i);
    const amt = document.createElement("span");
    amt.className = "env-amt";
    amt.textContent = peso(r.amount);
    const bills = document.createElement("span");
    bills.className = "env-bills";
    bills.textContent = `${billText(r.bills)} (${countBills(r.bills)} ${countBills(r.bills) === 1 ? "bill" : "bills"})`;
    li.append(who, amt, bills);
    ul.append(li);
  });
  if (p.reserve) {
    const li = document.createElement("li");
    li.className = "env env-reserve";
    const who = document.createElement("span");
    who.className = "env-who";
    who.textContent = "Reserve, unlabeled";
    const amt = document.createElement("span");
    amt.className = "env-amt";
    amt.textContent = peso(p.reserve);
    const bills = document.createElement("span");
    bills.className = "env-bills";
    bills.textContent = `${billText(p.reserveBills)}. Keep ${p.envelopes - state.kids.length} spare ${p.envelopes - state.kids.length === 1 ? "envelope" : "envelopes"}.`;
    li.append(who, amt, bills);
    ul.append(li);
  }
}

function renderToggles() {
  const box = $("#bill-toggles");
  if (!box.childElementCount) {
    for (const d of DENOMS) {
      const label = document.createElement("label");
      label.className = `bill-toggle b${d}`;
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = String(d);
      label.append(input, document.createTextNode(peso(d)));
      box.append(label);
    }
  }
  for (const input of box.querySelectorAll("input")) input.checked = Boolean(state.bills[input.value]);
}

// ---------- Labels, share, clear

function printEnvelopes() {
  if (!fillEnvelopes()) {
    $("#plan-msg").scrollIntoView({ block: "center" });
    return;
  }
  window.print();
}

const fromLine = () => {
  const from = state.from.trim();
  return from ? `From ${roleWord()} ${from}` : `From your ${roleWord()}`;
};

// One envelope per page: every inaanak, then the spares with a blank line.
// Also runs on the browser's own Print, so Ctrl+P gives envelopes too.
function fillEnvelopes() {
  const p = current;
  const box = $("#labels");
  box.replaceChildren();
  if (!p?.ok) return false;
  const year = new Date().getFullYear();
  const pages = p.rows.map((r, i) => ({ to: nameOf(state.kids[i], i), amount: state.showAmt ? peso(r.amount) : "" }));
  for (let i = state.kids.length; i < p.envelopes; i++) pages.push({ to: "", amount: "" });
  pages.forEach((pg, i) => {
    const sheet = document.createElement("div");
    sheet.className = "sheet";
    sheet.append(envelopeSVG({ ...pg, from: fromLine(), mode: `${roleWord()} Mode`, year, id: `env${i}` }));
    box.append(sheet);
  });
  return true;
}

// The first envelope, small, so the design is clear before printing.
function renderEnvPreview(p) {
  const box = $("#env-preview");
  const k = state.kids[0];
  const r = p.ok ? p.rows[0] : null;
  const to = k ? nameOf(k, 0) : "Inaanak 1";
  box.replaceChildren(
    envelopeSVG({
      to,
      from: fromLine(),
      amount: state.showAmt && r ? peso(r.amount) : "",
      mode: `${roleWord()} Mode`,
      year: new Date().getFullYear(),
      id: "envp",
      head: false,
    }),
  );
  box.setAttribute("aria-label", `Envelope preview for ${to}, flat, before cutting and folding`);
  const n = p.ok ? p.envelopes : state.kids.length;
  $("#env-count").textContent = n
    ? `${n} ${n === 1 ? "page" : "pages"}, one envelope each${p.ok && p.envelopes > state.kids.length ? `, spares included` : ""}. A4 or Letter.`
    : "";
}

function cardData() {
  const p = current;
  return {
    role: roleWord(),
    kids: state.kids.length,
    bills: p?.ok ? p.billCount : 0,
    envelopes: p?.ok ? p.envelopes : state.kids.length,
    ready: Boolean(p?.ok),
  };
}

async function share() {
  const msg = $("#share-msg");
  const data = cardData();
  if (!data.ready) {
    msg.textContent = "Finish the bank list first. The card counts what's in it.";
    return;
  }
  const canvas = $("#card");
  await drawCard(canvas, data);
  const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
  const file = new File([blob], `${data.role.toLowerCase()}-mode.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: shareText(data) });
      msg.textContent = "";
    } catch (err) {
      if (err?.name !== "AbortError") msg.textContent = "Sharing didn't go through. Try Copy text instead.";
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  msg.textContent = "Card saved as an image. Post it from your downloads.";
}

async function copyText() {
  const msg = $("#share-msg");
  const data = cardData();
  if (!data.ready) {
    msg.textContent = "Finish the bank list first. The card counts what's in it.";
    return;
  }
  try {
    await navigator.clipboard.writeText(shareText(data));
    msg.textContent = "Copied. No names, no amounts.";
  } catch {
    msg.textContent = shareText(data);
  }
}

function clearAll() {
  if (!confirm("Clear every inaanak and setting saved in this browser?")) return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing saved to clear */
  }
  state = fresh();
  nextId = 1;
  $("#undo").replaceChildren();
  syncInputs();
  renderKids();
  update();
}

// ---------- Teller view, bank list copy, and the bar that points to the list

function bankLines(p) {
  return [...DENOMS].reverse().filter((d) => p.totals[d]).map((d) => [d, p.totals[d]]);
}

function showTeller() {
  const p = current;
  if (!p?.ok) return;
  const ul = $("#teller-list");
  ul.replaceChildren();
  for (const [d, n] of bankLines(p)) {
    const li = document.createElement("li");
    li.className = `teller-row b${d}`;
    const count = document.createElement("span");
    count.className = "teller-n";
    count.textContent = `${n} ×`;
    const bill = document.createElement("span");
    bill.className = "teller-d";
    bill.textContent = peso(d);
    li.append(count, bill);
    ul.append(li);
  }
  $("#teller-total").textContent = `${p.billCount} fresh bills, ${peso(totalOf(p))} in all`;
  $("#teller-view").showModal();
}

async function copyBank() {
  const p = current;
  const msg = $("#bank-msg");
  if (!p?.ok) return;
  const text = [
    "Fresh bills for aguinaldo:",
    ...bankLines(p).map(([d, n]) => `${n} × ${peso(d)}`),
    `${p.billCount} bills, ${peso(totalOf(p))} in all`,
  ].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    msg.textContent = "Bank list copied.";
  } catch {
    msg.textContent = "Couldn't copy here. Use Show the teller instead.";
  }
}

const totalOf = (p) => Object.entries(p.totals).reduce((s, [d, n]) => s + d * n, 0);

let bankInView = false;
function renderPeek(p) {
  const peek = $("#peek");
  peek.hidden = !p.ok || bankInView;
  if (p.ok) $("#peek-btn").textContent = `Bank list: ${p.billCount} fresh bills, ${peso(totalOf(p))}`;
}

function watchBank() {
  if (!("IntersectionObserver" in window)) return;
  new IntersectionObserver(([entry]) => {
    bankInView = entry.isIntersecting || entry.boundingClientRect.top < 0;
    if (current) renderPeek(current);
  }).observe($("#h-bank").closest(".part"));
}

// ---------- Wiring

function syncInputs() {
  $("#budget").value = state.budget ? state.budget.toLocaleString("en-PH") : "";
  $("#buffer").value = String(state.bufferPct);
  $("#thick").checked = state.thick;
  $("#from").value = state.from;
  $("#show-amt").checked = state.showAmt;
  for (const r of document.querySelectorAll('input[name="role"]')) r.checked = r.value === state.role;
}

$("#budget").addEventListener("input", (e) => {
  state.budget = clampInt(digits(e.target.value) || 0, 0, LIMITS.budget);
  update({ settle: true });
});
$("#budget").addEventListener("change", (e) => {
  e.target.value = state.budget ? state.budget.toLocaleString("en-PH") : "";
});
$("#buffer").addEventListener("input", (e) => {
  state.bufferPct = clampInt(e.target.value, 0, LIMITS.bufferPct);
  update();
});
$("#thick").addEventListener("change", (e) => {
  state.thick = e.target.checked;
  update();
});
$("#from").addEventListener("input", (e) => {
  state.from = e.target.value.slice(0, LIMITS.name);
  renderEnvPreview(current);
  save();
});
$("#show-amt").addEventListener("change", (e) => {
  state.showAmt = e.target.checked;
  renderEnvPreview(current);
  save();
});
$("#bill-toggles").addEventListener("change", (e) => {
  if (e.target.matches("input")) {
    state.bills[e.target.value] = e.target.checked;
    update();
  }
});
for (const r of document.querySelectorAll('input[name="role"]')) {
  r.addEventListener("change", (e) => {
    state.role = e.target.value === "ninang" ? "ninang" : "ninong";
    update();
  });
}
$("#kids").addEventListener("input", onKidInput);
$("#kids").addEventListener("change", onKidInput);
$("#kids").addEventListener("click", onKidClick);
$("#kids").addEventListener("keydown", onKidKey);
$("#teller").addEventListener("click", showTeller);
$("#teller-done").addEventListener("click", () => $("#teller-view").close());
$("#copy-bank").addEventListener("click", copyBank);
$("#peek-btn").addEventListener("click", () => $("#h-bank").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
window.addEventListener("beforeprint", () => {
  if (!$("#labels").childElementCount) fillEnvelopes();
});
window.addEventListener("afterprint", () => $("#labels").replaceChildren());
watchBank();
$("#add-kid").addEventListener("click", addKid);
$("#print").addEventListener("click", printEnvelopes);
$("#share").addEventListener("click", share);
$("#copy").addEventListener("click", copyText);
$("#clear").addEventListener("click", clearAll);

syncInputs();
renderKids();
update();
document.fonts?.ready.then(() => drawCard($("#card"), cardData())).catch(() => {});
