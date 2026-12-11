// Release gate summary: reads what gate.yml produced and prints one table.
// Exits 1 if any line fails. Also prints a few pictures as base64 so they can
// be read back from the job log.
import { existsSync, readFileSync } from "node:fs";

const OUT = "test-results/gate";
const lines = [];
const row = (check, pass, detail) => lines.push({ check, pass, detail });

// Browser checks, per engine and size.
const results = existsSync(`${OUT}/results.jsonl`)
  ? readFileSync(`${OUT}/results.jsonl`, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
  : [];
const byCheck = {};
for (const r of results) (byCheck[r.check] ??= []).push(r);
const expect = { console: 6, "layout-0-1-35": 6, "tap-targets": 6, name: 6, "peso-format": 6, "print-dom": 1 };
for (const [check, want] of Object.entries(expect)) {
  const rs = byCheck[check] ?? [];
  const failing = rs.filter((r) => !r.pass);
  row(check, rs.length === want && failing.length === 0, rs.length === want ? (failing.length ? failing.map((r) => `${r.project}: ${JSON.stringify(r.detail)}`).join(" | ") : `${rs.length} runs pass`) : `ran ${rs.length} of ${want}`);
}
if (byCheck["print-dom"]) row("print-dom-size", true, JSON.stringify(byCheck["print-dom"][0].detail));

// PDF measurements.
if (existsSync(`${OUT}/pdf.jsonl`)) {
  for (const l of readFileSync(`${OUT}/pdf.jsonl`, "utf8").trim().split("\n").filter(Boolean)) {
    const p = JSON.parse(l);
    row(`pdf ${p.pdf.split("/").pop()}`, p.pass, `${p.pages} pages; ${p.fails.join("; ") || "ok"}; ${JSON.stringify(p.page1)}`);
  }
} else row("pdf", false, "no measurements");

// Lighthouse, median of the runs.
const lh = [1, 2, 3].map((i) => `${OUT}/lighthouse-${i}.json`).filter(existsSync).map((f) => JSON.parse(readFileSync(f, "utf8")));
if (lh.length) {
  const med = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const perf = med(lh.map((r) => Math.round(r.categories.performance.score * 100)));
  const a11y = med(lh.map((r) => Math.round(r.categories.accessibility.score * 100)));
  const lcp = med(lh.map((r) => r.audits["largest-contentful-paint"].numericValue));
  const first = lh[0];
  const misses = Object.values(first.audits).filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode === "binary").map((a) => a.id);
  row("lighthouse performance", perf >= 90, `median ${perf} of ${lh.length} runs (${lh.map((r) => Math.round(r.categories.performance.score * 100)).join(", ")})`);
  row("lighthouse accessibility", a11y >= 90, `median ${a11y}; audits not passed: ${misses.join(", ") || "none"}`);
  row("LCP slow 4G", lcp < 2500, `median ${Math.round(lcp)} ms (${first.configSettings.formFactor}, ${first.configSettings.throttlingMethod}, rtt ${first.configSettings.throttling.rttMs} ms, ${first.configSettings.throttling.throughputKbps} kbps, cpu x${first.configSettings.throttling.cpuSlowdownMultiplier}); lighthouse ${first.lighthouseVersion}`);
  const ce = first.audits["errors-in-console"];
  row("lighthouse console", ce?.score === 1, ce ? `${ce.details?.items?.length ?? 0} errors` : "no audit");
} else row("lighthouse", false, "no runs");

let failed = false;
console.log("\n| Check | Result | Detail |\n| --- | --- | --- |");
for (const l of lines) {
  failed ||= !l.pass;
  console.log(`| ${l.check} | ${l.pass ? "PASS" : "FAIL"} | ${String(l.detail).replace(/\|/g, "/").slice(0, 1500)} |`);
}
for (const l of lines) console.log(`::${l.pass ? "notice" : "error"} title=gate ${l.check}::${l.pass ? "PASS" : "FAIL"} ${String(l.detail).slice(0, 900)}`);

// Pictures for review, readable from the log.
for (const f of process.argv.slice(2)) {
  if (!existsSync(f)) continue;
  console.log(`=====BEGIN ${f}=====`);
  console.log(readFileSync(f).toString("base64"));
  console.log(`=====END ${f}=====`);
}
// exitCode, not exit(): exit() can cut off the pictures still being written.
process.exitCode = failed ? 1 : 0;
