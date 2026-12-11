# Launch gate: Pamasko

Fred's base gate and Pamasko gate (Dec 11, 2026). It runs on every pull request in `.github/workflows/gate.yml`, on GitHub's browsers, and nothing goes to main unless it passes. Evidence for each line is the run linked below. Its `gate-evidence` artifact holds the screenshots, the three Lighthouse reports and the printed PDFs, kept 90 days. `npm run gate` runs the same checks on a machine with Playwright browsers.

Run: https://github.com/acbalaga/pamasko/actions/runs/48755097603 (pull request 1, commit 97be8cb, with the home-screen icons in; first full pass was run 48748628257).

## Base gate

| Line | Result | Evidence | Date |
| --- | --- | --- | --- |
| Lighthouse mobile: Performance at least 90 | Pass, 100 | Lighthouse 13.8.0, mobile preset, median of 3 runs (98, 100, 100). Reports `lighthouse-1.json` to `-3.json` | 2026-12-11 |
| Lighthouse mobile: Accessibility at least 90 | Pass, 100 | Same reports. No accessibility audit fails | 2026-12-11 |
| LCP under 2.5 s on simulated slow 4G | Pass, 0.76 s | Same reports: simulated throttling, 150 ms RTT, 1.6 Mbps, 4x CPU slowdown (Lighthouse's slow 4G profile). Served without compression, so the live site, which Cloudflare compresses, should be the same or faster | 2026-12-11 |
| 0 console errors or warnings through one full use loop | Pass, 0 | `gate.spec.mjs` "one full use loop": budget, 4 inaanak, a fixed amount, Ninang, reserve slider, bill toggles, teller view, copy bank list, name and amount on envelopes, print, copy text, share card, remove and undo, reload, clear everything. Errors and warnings both counted, on all 6 engine and size runs. Lighthouse's console audit also clean | 2026-12-11 |
| Renders at 360x640, 390x844, 430x932 portrait, no sideways scroll | Pass | "layout holds" test on all 6 runs: page width never exceeds the screen, no element sticks out, no overlap inside an inaanak row. Screenshots `<engine>-<size>-<n>-inaanak.png` | 2026-12-11 |
| iOS Safari and Android Chrome engines | Pass | Every browser line ran in Playwright WebKit (iPhone 14 profile) and Chromium (Pixel 7 profile) at all three sizes. These are the engines, not real phones | 2026-12-11 |
| Tap targets at least 44x44 px | Pass, after fixes | "every tap target" test measures every link, button, field, summary and checkbox or radio label, with both open sections and the teller view showing. Fixed for this: Ninong/Ninang switch (about 42 px), reserve slider (32 px), Undo (36 px wide) and footer link (about 25 px) are now 46 px | 2026-12-11 |
| Fonts are free-license | Pass | See Fonts below. Licence text in `public/fonts/` | 2026-12-11 |
| Copy: funny, not corny | Pass | See Copy review below | 2026-12-11 |

## Pamasko gate

| Line | Result | Evidence | Date |
| --- | --- | --- | --- |
| No leftover "Ninong Mode" in UI, title, meta tags or OG image | Pass | Browser test reads the title, every meta tag, the page text and every aria-label with Ninong and with Ninang picked: none. Unit test scans every file in `public/`: none. There is no OG image; the share card says Pamasko. Kept on purpose: the Ninong and Ninang switch, which sets "From Ninong Fred". The saved-plan key in the browser is still `ninong-mode:v1` so saved plans survive; nobody sees it | 2026-12-11 |
| Pesos read ₱1,234; totals match the entries | Pass | Unit tests: `peso()` from 0 to ₱1,000,000, and with 1 and 35 inaanak every envelope's bills add to its amount and the bank list adds to the envelopes plus the reserve. Browser test checks every peso amount on the page and in the fields at ₱123,456 on all 6 runs. Fixed for this: grouping no longer depends on the phone's locale settings | 2026-12-11 |
| 0, 1 and 30+ inaanak without layout break | Pass | Same "layout holds" test with 0, 1 and 35 inaanak (one with a 35-letter name), all 6 runs | 2026-12-11 |
| Envelopes print to PDF at A4 and US Letter at 100%; panels within 1 mm; lines inside a 5 mm margin | Pass | Chromium prints the PDFs. `scripts/gate-pdf.mjs` renders every page at 10 px per mm and measures the lines on the paper. A4 and Letter alike: front 90 x 190.3 mm, back 89.9 to 90 mm, flap 40 mm, side tab 12 mm, bottom tab 9.9 mm, 50 mm scale bar measures 50 mm. Nearest cut or fold line to an edge: 9.2 mm (A4), 11.8 mm (Letter). Nearest printing of any kind: 8.2 mm. 5 pages each for 4 inaanak and a spare | 2026-12-11 |
| Envelope legible in black and white | Pass, after a fix | Unit test: text contrast at least 4.5:1 and lines at least 3:1 in grayscale, by both the WCAG and the older printer-driver weighting. The dashed fold line was 2.95:1 on the flap, so it is now a little darker. Grayscale render of page 1 checked by eye | 2026-12-11 |

Not covered by this gate: printing from Safari or Firefox (the PDF line uses Chromium's print path), real phones, and an envelope printed and folded on paper.

## Fonts

| Font | Use | Licence |
| --- | --- | --- |
| Atkinson Hyperlegible Next (400 and 700) | Page, printed envelopes, share card | SIL Open Font License 1.1 |

No other font ships. If it fails to load, the page falls back to the phone's own system font.

## Copy review

The rule: dry, specific and true. One joke per section at most, and only where it is also information.

- **Reserve hint:** "For the ones whose parents remember you better than you remember them." Says what the reserve is for. Keeps.
- **Closeness option:** "Once a year, if that." True, plain. Keeps.
- **Little ones:** "At that age, thickness is the whole review." Explains why the setting exists. Keeps.
- **Amount off by default:** "Off by default, so nobody compares envelopes at the reunion." Explains the default. Keeps.
- **Share card lines:** "Manageable.", "Still manageable, technically.", "This is now a logistics operation.", "Godparent at scale." Short, no puns. Keeps.
- **Everything else** (errors, hints, buttons) is plain instruction. No exclamation marks, emoji or em dashes anywhere in the page.
