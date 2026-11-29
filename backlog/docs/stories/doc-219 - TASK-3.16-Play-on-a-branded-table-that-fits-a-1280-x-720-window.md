---
id: doc-219
title: 'TASK-3.16: Play on a branded table that fits a 1280 x 720 window'
type: other
created_date: '2026-11-29T12:23:00Z'
updated_date: '2026-11-29T12:23:00Z'
---
# TASK-3.16: Play on a branded table that fits a 1280 x 720 window

Status: Done (pending merge) · Completed: 2026-11-29 · Epic: TASK-3 - Play hands at the table · Milestone: m-2 · Requirements: REQ-060 · Branch: doit/TASK-3.16

## What was asked
The Table screen should fit a 1280 x 720 window in the TLH dark theme. That means a 10-seat table with no sideways scroll, theme colours (charcoal, felt #2F6B4F, red #D7262E, navy #1F3A6E, silver #C9CED6), and a recorded decision on which action button carries the red. The hand result sits on the felt, and the open review panel, the result and Deal next hand all fit. The side-pot result block with Deal next hand fits without vertical scroll. The duplicated e2e helpers move to `e2e/support/`. Nine ACs, checked in Chromium and WebKit. Spec: doit/TASK-3.16/spec.md.

## Assumptions made without asking — please review
Zero questions were asked. Autopilot took the recommended option on each point below.

| ID | Assumption / decision | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | No action button carries the red accent. Red stays on the Hint toggle, the to-act seat, the selected Speed option and Deal next hand. | yes | The learner is not nudged toward any action (AC#3). | Add a red class to one action button |
| Q-2 | The table is a fixed 832 px column on the left. The right column is always reserved for the review panel. | yes | Nothing moves when the panel opens or closes (AC#7). | Centre the table and shift it on panel open |
| Q-3 | The "TLH Trainer" h1 is visually hidden on the Table screen (CSS only). It stays in the markup and keeps focus. | yes | It frees the vertical space, and the locked h1 check still holds. | Remove the `.table-screen > h1` rule |
| Q-4 | Navy fill on the Home and Leave table buttons. Silver for the bot seats' style · stack line. | yes | AC#2 needs navy and silver in use. | Edit the colours in `styles.css` |
| Q-5 | Six locked e2e specs edited, helper moves only. No assertion, expected value or test name changed. They are `table`, `action-bar`, `table-display`, `next-hand`, `review` and `home` (`countReplayDraws` only). `table.spec.ts` also drops the unreachable `?? ''` fallback. | n/a | AC#4 and AC#6 ask for shared helpers. | Revert the six files and keep local copies |
| A-1 | AC#1 and AC#8 are checked with the hint closed. An open hint card may push the action bar below the fold. | yes | The hint card is in normal flow (TASK-8.1), and the locked hint spec checks it never covers the bar. | Overlay the card or cap its height |
| A-2 | "The open panel fits" means the panel box is inside the viewport and its content scrolls inside it. | yes | Four entries with 9 opponents are 1823 px tall. | Shrink the entry text |
| A-3 | Only the specs named by the ACs, plus `home.spec.ts`, get the helper move. The other specs keep their own `checkOrCall` copies. | yes | Each extra spec is another locked file. | Sweep all 18 specs |
| A-4 | `body` keeps the browser's 8 px margin. The layout budget allows for it. | yes | A global reset would change locked layouts on other screens. | `body { margin: 0 }` |
| A-5 | Only the felt's Pot winners, Winners and Shown hands rows use smaller rows: 32 px min height, 14 px text, 22 x 31 px cards. | yes | Measured: the side-pot block (193 px) then fits above the user seat. | Keep the 42 px rows |
| Dev-1 | Side-pot-held scenes (`side-pot-held`, `split-side-pot-held`) added to the records harness. | yes | They show Deal next hand under a closed held review (SPEC-06). | Remove the scenes and the SPEC-06 cases |
| Dev-2 | `openRecordsHarness` loads the app's `styles.css` as an inline style tag. | yes | The unstyled harness made `review-badge.spec.ts` flaky in WebKit once the result moved onto the felt. | Drop the tag and fix the flake another way |
| Dev-3 | CI fix: seat boxes no longer depend on the font. Bot seats are capped at 190 px and the user seat at 312 px. Seats are re-placed for 8-10 players, and layouts for 2-7 players are unchanged. The user seat shows "You" and the position on two lines. A long bot style text is cut with an ellipsis, and the stack always shows in full. | yes | Linux fonts are wider than macOS fonts, and seats 4 and 5 overlapped at 10 players. | Revert commit c3ebacda (it brings back the font-dependent overlap) |

## What was built
- `src/ui/table/Table.tsx`: `<HandResult>` renders inside `.table-felt`, after the pot line.
- `src/ui/styles.css`:
  - `.table-screen` is always 1280 px max with 8 px side padding. `.table-main` is `flex: 0 1 832px`, and the `:has(.review-panel)` width switch is gone.
  - The result band is capped at 412 px on a translucent charcoal band.
  - The review panel has a `max-height` and scrolls inside itself.
  - Navy Home/Leave buttons and silver `.seat-line`.
  - CI fix: seat width caps and fixed line heights.
- `src/table/table-view.ts`: `slotPosition` uses tuned slot angles for 8-10 seats (wider gap beside the user seat, top seat at least 10% down). 2-7 seats are unchanged.
- `e2e/support/table-locators.ts`, `paused-clock.ts` and `table-harness-bundle.ts`: shared locators and helpers (`expectSeatsFit`, `installPausedClock`, `runFor1000`, `nextTurnPaused`, `countReplayDraws`, and others).
- `e2e/support/table-scenes.tsx`: the side-pot-held scenes.
- New tests:
  - `e2e/branded-table.spec.ts` (SPEC-01..06, locked, 42 asserts).
  - `tests/ui/felt-result.test.tsx` (SPEC-08).
  - `tests/table/seat-slots.test.ts` (the seat gap at 2-10 seats, added by the CI fix).
- Six locked specs edited, as in Q-5. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, 5, 8 | Playwright, Chromium and WebKit: 10 seats on every street, no overlap, no horizontal scroll | Pass | `branded-table.spec.ts`, judge verdict-1 |
| SPEC-02 | AC#2 | Computed-style colour checks | Pass | same |
| SPEC-03 | AC#3 | No action button has the red accent | Pass | same |
| SPEC-04 | AC#6 | Result sits on the felt | Pass | same + `felt-result.test.tsx` |
| SPEC-05 | AC#7 | Panel open: fits, same table width, same-origin requests only | Pass | same |
| SPEC-06 | AC#9 | Side-pot and split side-pot result plus Deal next hand fit | Pass | same |
| SPEC-07 | AC#4 | "Your actions" name kept, helpers in `e2e/support`, locked specs re-run | Pass | six edited specs |
| SPEC-08 | AC#6 | Unit test of the result markup inside the felt | Pass | `felt-result.test.tsx` |
| SPEC-09 | DoD | Full suite, lint, typecheck, coverage, no outside requests | Pass | gates build-2, fix-3 |

- Judge round 1 was PASS: 9 of 9 ACs and 12 of 12 DoD items proven, with the full e2e run at 499 passed. The judge's holdout font and long-name stress was clean.
- CI: the first build (ef751d71) failed on Linux with a 10-seat overlap (run 46258166698). CI fix c3ebacda is green (runs 46260774940 and 46260774929). Gate runs: 3.

## Review
Round 1 and round 2 had no blocking findings. Both security reviews were clean.

### Non-blocking review notes (deliberately not fixed)
- MINOR: the seat-slots test uses an 8 px gap, but the badges are about 9-10 px. The judge holdout found the badges clear in practice.
- MINOR: no automated test shows that a long style text never clips the stack. The judge holdout verified it by hand.
- MINOR (round 1): the records harness CSS is loaded two ways.
- NIT: a duplicate overflow check.
- NIT: the `CROWDED_MIN_TOP` comment.

## How to try it
`npm test`, then `npx playwright test e2e/branded-table.spec.ts`. To see it, run `npm run dev`, start a 10-player game and play a hand with the review open.

## Run metrics
Questions 0 · assumptions logged 5 plus 5 autopilot decisions plus 3 deviations · review rounds 2 · judge rounds 1 (PASS) · gate runs 3 · escalations 0 · sendbacks 0 · changed lines about 4,000 including doit artefacts (the code diff is smaller, and I did not measure it).

## Known limitations and follow-ups
- [trainer] Judge J-1-01 (MEDIUM, user-visible): in a showdown with a winner plus a shown hand, the 412 px result band squeezes its columns. "Pair of kings" breaks one word per line and "You win $188" wraps onto 2-3 lines. The change is to give the winner and hand text enough width on the felt result. Owner: add an AC to TASK-4.4 (table and felt art) if the orchestrator finds no better-fitting task after searching.
- Not tracked (below the value bar, minor): the 8 px versus 9-10 px badge gap margin, the missing long-style-text clip test, the duplicate harness CSS and the two NITs. Each was checked by the judge holdout or has no user impact.
- [infra] None. The Linux-versus-macOS failure is fixed in this story.

## Lessons for the factory (proposals — not applied)
- Linux font metrics differ from macOS. Layout specs and seat geometry should cap box sizes, not rely on measured text. The first build passed locally and failed on CI. Proposal: add a line to the spec template's layout guidance, "size boxes with explicit caps; do not depend on font width".
- The builder could run the layout e2e against a wider-font fallback before the first push, so the font problem shows up before CI.
