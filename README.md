# Pamasko

Plan your aguinaldo before the bank runs out of fresh bills.

A small planner for ninongs and ninangs. Put in your budget and your inaanak, and it gives you the bank list (how many of each fresh bill to ask for), what goes in each envelope, printable cut-and-fold envelopes and a share card that shows counts only.

- **Live:** https://pamasko.acbalaga.dev (not deployed yet)
- **Spec:** [docs/SPEC.md](docs/SPEC.md)
- **For Claude Code:** [CLAUDE.md](CLAUDE.md)

Built by Fred with Claude. Part of [acbalaga.dev](https://acbalaga.dev).

Everything runs in the browser. No accounts, no server code, no cookies. The plan is kept in this browser's localStorage and nowhere else, and the share card never shows names or amounts.

## Develop

Node 22.12 or later. Plain HTML, CSS and ES modules in `public/`, no build step.

```
npm ci
npm test          # allocation and bill logic, including a 2,000-run property test
npm run budget    # page weight without fonts must stay under 150 KB
npm run serve     # http://127.0.0.1:8788 with the real security headers
npx playwright install chromium
npm run e2e       # phone and desktop smoke tests, screenshots in test-results/screens
```

GitHub Actions runs all of it on every push and keeps the screenshots as a build artifact.

## Connect to Cloudflare and deploy

One Worker serving static assets from `public/`. Nothing deploys until you connect the repo.

1. In the Cloudflare dashboard, open **Workers & Pages**, then **Create**, then **Import a repository**.
2. Pick GitHub and this repo. If it isn't listed, give the Cloudflare GitHub app access to it (it's private).
3. Keep the project name `pamasko` (it must match `name` in `wrangler.jsonc`).
4. Build command: leave empty. Deploy command: `npm run deploy` (runs the tests and the size check, then `wrangler deploy`). Production branch: `main`.
5. Save and deploy. The first deploy attaches **pamasko.acbalaga.dev** as a custom domain from the `routes` entry in `wrangler.jsonc`, which works because the acbalaga.dev zone is on the same Cloudflare account. No DNS records to add by hand.
6. Optional: turn on cookieless Web Analytics for the Worker. The CSP allows nothing from other origins, so use the dashboard's automatic setup, not a pasted script tag.

From then on, every push to `main` deploys. Other branches get preview URLs.

To deploy by hand instead: `npx wrangler login`, then `npm run deploy`.

## Home-screen icon

The icon is an open aguinaldo envelope with fresh bills and a gold parol seal, drawn by `scripts/make-icons.py` (needs Pillow). Run `python3 scripts/make-icons.py` to redraw the PNGs in `public/icons/`; `public/manifest.webmanifest` and the head of `index.html` point at them.

## Launch gate

Every pull request runs Fred's launch gate on GitHub (Lighthouse, Chromium and WebKit at three phone sizes, printed-envelope measurements). Results and evidence: [GATE.md](GATE.md). Nothing merges to main on a fail.
