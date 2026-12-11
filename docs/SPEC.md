# Pamasko: Spec

Source of truth for the build. Written Dec 11, 2026, from the acbalaga.dev Next Builds research doc, tightened for tone. Target: live on pamasko.acbalaga.dev by Dec 20, 2026.

## What it is

An aguinaldo planner for ninongs and ninangs. You enter a budget and your inaanak. It splits the budget by age and how close you are, rounds every envelope to amounts you can actually hand over, and tells you exactly which fresh bills to ask the bank for. Then it prints cut-and-fold envelopes and makes a share card that shows counts only.

One screen, mobile first, no accounts, no server. Everything stays on the phone.

## Tone

English with Filipino terms. Dry, specific and true, never punny. One small joke per section at most, and only where it is also information. No "Merry Christmas, mga inaanak!" energy, no exclamation marks in the UI, no emoji in the UI, no em dashes.

The test for any line: would a tired ninong in a bank queue on Dec 22 smile at it, or roll their eyes? Cut the eye-rollers.

Good: "Reserve for surprise inaanak. The ones whose parents remember you better than you remember them."
Cut: "Ho ho ho! Time to be the best ninong ever!"

## Flow

1. **Budget.** Total aguinaldo budget in pesos. A reserve for surprise inaanak, 10% by default (0 to 50%), so the ones who show up at Noche Buena are covered.
2. **Inaanak.** Add each one: a name (stays on the device), an age group and how close you are. Any amount can be fixed by hand; fixed amounts are taken out first and the rest is split.
3. **The split.** Every envelope gets at least the smallest bill. The rest is split by weight and rounded to the smallest bill size you chose. Leftover pesos that cannot make a bill stay with you.
4. **Bank list.** How many of each bill to ask for, including the reserve, with the total and the bill count. Bills you do not want (₱20 and ₱200 are off by default) can be switched off.
5. **Envelopes.** Print one cut-and-fold envelope per page (90 x 190 mm; Philippine bills are all 160 x 66 mm and go in flat, with room to spare even at 90% print scale) with "For Yosef / From Ninong Fred" on the front and cut and fold lines drawn in. Spares print with a blank name line. The amount is off by default.
6. **Share.** A 1080 by 1350 card with the number of inaanak, fresh bills and envelopes. No names, no amounts.

A Ninong or Ninang toggle changes the "From" line on the envelopes. The build itself is called Pamasko.

## Weights

| Age group | Weight | | Closeness | Weight |
| --- | --- | --- | --- | --- |
| Baby (0 to 2) | 0.6 | | Close (you see them often) | 1.5 |
| Kid (3 to 7) | 0.8 | | Regular | 1.0 |
| Grade school (8 to 12) | 1.0 | | Once a year, if that | 0.6 |
| Teen (13 to 17) | 1.25 | | | |
| College or working (18+) | 0.6 | | | |

Envelope weight is age times closeness. These are starting values, not a rule; fixed amounts override them.

## Bills

Philippine banknotes: ₱20, ₱50, ₱100, ₱200, ₱500, ₱1000. Defaults on: 50, 100, 500, 1000.

- Each envelope is a multiple of the smallest bill on, so it can always be paid exactly.
- Fewest bills per envelope, except **thicker envelopes for little ones** (on by default): babies and kids get bills of ₱100 and below when the envelope is ₱1,000 or less. Small kids judge by thickness.
- The reserve is broken into ₱100s and ₱50s (or the nearest bills on), since surprise inaanak are rarely teenagers.

## Share card

Counts only: inaanak, fresh bills, envelopes (inaanak plus a few spares from the reserve). One dry line by inaanak count:

| Inaanak | Line |
| --- | --- |
| 1 to 3 | Manageable. |
| 4 to 9 | Still manageable, technically. |
| 10 to 19 | This is now a logistics operation. |
| 20 or more | Godparent at scale. |

Plus the address pamasko.acbalaga.dev. Shared through the phone's share sheet as an image, or downloaded where sharing files is not supported. A text version can be copied.

## Privacy and security

- No server code, no API, no cookies, no analytics beyond cookieless Cloudflare Web Analytics if Fred turns it on.
- Saved in localStorage on the device; "Clear everything" removes it.
- User text is only ever set with textContent, never as HTML.
- Strict headers: CSP `default-src 'self'`, no third-party origins, `frame-ancestors 'none'`, HSTS.

## Limits

Budget up to ₱1,000,000. Up to 60 inaanak. Names up to 40 characters.

## Stack and deploy

Plain HTML, CSS and ES modules, no runtime dependencies and no build step. One Cloudflare Worker with static assets only (`public/`), custom domain pamasko.acbalaga.dev, same pattern as Balikbayan Box. Tests: `node --test` for the split and bill logic, Playwright at phone width for the page.

## Acceptance

- [ ] Envelope amounts plus reserve plus leftover equal the budget, for any input.
- [ ] Every envelope can be paid exactly in the bills that are on.
- [ ] Works at 360 px wide with no sideways scroll.
- [ ] Share card has no names and no peso amounts.
- [ ] Reload keeps the plan; "Clear everything" removes it.
- [ ] Page weight under 150 KB excluding fonts.
