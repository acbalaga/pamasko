# CLAUDE.md for Ninong Mode

Read `docs/SPEC.md` first. It is the source of truth, including the tone rules. Ask Fred before changing anything it states as a decision.

## What this is

A client-side aguinaldo planner served as static assets by one Cloudflare Worker at https://pamasko.acbalaga.dev. Workers Builds deploys `main`, so keep `main` green.

## Layout

- `public/plan.js`: pure logic (weights, allocation, fewest-bills breakdown). No DOM. Covered by `test/plan.test.mjs`.
- `public/app.js`: DOM wiring and localStorage. `public/card.js`: share card canvas and share text.
- `public/_headers`: CSP and security headers. `scripts/serve.mjs` serves them locally.
- `e2e/smoke.spec.mjs`: Playwright at phone (360 px) and desktop width.

## Rules

- No server code, accounts, cookies or third-party origins. CSP stays `default-src 'self'`.
- User text goes into the page through `textContent` only.
- The share card and share text never include names or peso amounts.
- No runtime dependencies. Dev dependencies pinned exactly, lockfile committed.
- Page weight without fonts stays under 150 KB (`npm run budget`).
- Copy: English with Filipino terms, dry, one joke per section at most, no em dashes.
- Footer keeps "Built by Fred with Claude" linking to https://acbalaga.dev.
- Before calling work done: `npm test`, `npm run budget`, `npm run e2e`.
