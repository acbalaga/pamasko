# Pamasko

Plan your aguinaldo before the bank runs out of fresh bills.

**Use it: [pamasko.acbalaga.dev](https://pamasko.acbalaga.dev)**

Every December, ninongs and ninangs in the Philippines hand out aguinaldo: cash gifts for their inaanak (godchildren), in fresh bills if the bank still has any. Pamasko takes your budget and your list of inaanak, and works out how much goes in each envelope and exactly which bills to ask the teller for.

<img src="docs/images/bank-list.png" width="390" alt="The bank list for a 15,000 peso budget and four inaanak: 12 thousand-peso bills, 1 five hundred, 24 one hundreds and 2 fifties, 39 fresh bills in all.">

## What it does

- **Splits the budget** by age and how close you are. Any amount can be fixed by hand.
- **Holds a reserve** for surprise inaanak, 10% unless you change it.
- **Writes the bank list**: how many of each bill, with a large-type view to show the teller.
- **Prints cut-and-fold envelopes**, one per page on A4 or Letter. Bills go in flat.
- **Makes a share card** with counts only. No names, no amounts.

The weights, bill rules and limits are in [docs/SPEC.md](docs/SPEC.md).

## Privacy

Everything runs in your browser. There are no accounts, no cookies and no server code. Names and amounts are saved in that browser's localStorage and are not sent anywhere. **Clear everything** removes them. On a shared phone or computer, anyone using the same browser can see the plan until you do.

The [Content Security Policy](public/_headers) limits the page to its own origin.

## Run it locally

You need Node 22.12 or later. The app is plain HTML, CSS and ES modules in `public/`, with no build step and no runtime dependencies.

```bash
npm ci
npm run serve
```

Then open http://127.0.0.1:8788.

## Test

| Command | Checks |
| --- | --- |
| `npm test` | The split and bill logic, including a 2,000-run property test |
| `npm run budget` | Page weight without fonts stays under 150 KB |
| `npm run e2e` | The page in Chromium at phone and desktop width |
| `npm run gate` | The full launch gate: Chromium and WebKit at three phone sizes, printed envelopes measured to the millimetre |

The browser tests need `npx playwright install chromium webkit` once. The gate also needs `pdftoppm` (from poppler). Lighthouse runs only on GitHub, so a local gate run marks that line as failed.

GitHub Actions runs the tests and the gate on every pull request, plus three Lighthouse runs. The launch results are in [GATE.md](GATE.md).

## Where things are

| Path | What it holds |
| --- | --- |
| `public/plan.js` | Weights, split and fewest-bills logic. No DOM |
| `public/app.js` | The page and localStorage |
| `public/envelope.js` | The printable envelope, drawn as SVG in millimetres |
| `public/card.js` | The share card and share text |
| `public/_headers` | Security headers |
| `scripts/` | Local server, size check, gate measurements, icon drawing |
| `test/`, `e2e/` | Unit and browser tests |

## Deploy your own

Pamasko is one Cloudflare Worker serving `public/` as static assets. In `wrangler.jsonc`, change `name`, and change the `routes` pattern to a domain on your Cloudflare account (or remove `routes` to use the workers.dev address). Then:

```bash
npx wrangler login
```

```bash
npm run deploy
```

`npm run deploy` runs the unit tests and the size check first. The live site deploys from `main` through Cloudflare Workers Builds.

The site address also appears in `public/card.js` and `public/envelope.js`, so change it there too.

## License

The font, Atkinson Hyperlegible Next, is under the [SIL Open Font License 1.1](public/fonts/LICENSE-Atkinson-Hyperlegible-Next.txt). No open-source license has been chosen for the code.

Built by Fred with Claude. More at [acbalaga.dev](https://acbalaga.dev).
