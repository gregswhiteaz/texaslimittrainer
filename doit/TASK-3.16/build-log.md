# Build: TASK-3.16 (BUILD)

## What I did
- D-7 helper move: `e2e/support/table-locators.ts` gained the shared locators and helpers (`checkOrCall` has no `?? ''`; `expectSeatsFit(page, count = 6)`; `seatItems` is `li[data-seat]` in the Seats list), `paused-clock.ts` gained `installPausedClock`, `runFor1000`, `slices`, `slicesUntil`, and `table-harness-bundle.ts` gained `countReplayDraws` (into `window.__replayDraws`) and `replayDraws(page)`. The six locked specs (table, action-bar, table-display, next-hand, review, home) had their copies deleted and import these. Only helper definitions and imports changed, plus the two reads the spec named: `__tableDisplayDraws` reads became `replayDraws(page)`, and next-hand's `draws` is `replayDraws`. No assertion, expected value or test name changed.
- `Table.tsx`: `<HandResult>` is now the last child of `.table-felt`, after the pot line.
- `styles.css`: D-1 (action buttons were already neutral, unchanged); D-2 `.table-screen` 1280 px max with 8 px side padding (8+8 body + 8+8 padding + 832 + 16 + 400 = 1280), `.table-main` `flex: 0 1 832px`, `:has(.review-panel)` rule removed; D-3 `.table-screen > h1` visually hidden; D-4 ring 56/96/76 with 8 px below, felt 372 px tall with an 8 px gap and 0 24px 28px padding, result band max 412 px wide on rgba(14,15,18,0.55) with no border, rows 32 px tall, 14 px text, 22 x 31 px cards; Deal next hand and the review badge have an 8 px top margin (vertical budget); D-5 panel `max-height: calc(100vh - 106px)` with `overflow-y: auto`; D-6 Home and Leave table buttons navy #1f3a6e, `.seat-line` silver #c9ced6.
- New `e2e/branded-table.spec.ts` (SPEC-01..06) and `tests/ui/felt-result.test.tsx` (SPEC-08).

## Judgment calls
- SPEC-06 says the side-pot scenes show Deal next hand ("the scene passes a review"), but `side-pot-showdown` and `split-side-pot` pass `review = null`, so Deal next hand does not render. I added two scene names, `side-pot-held` and `split-side-pot-held`. They show the same states with a closed held review (`{ entries: [], open: false }`, as after Close review). The existing scenes, and the locked tests that use them, are unchanged. split-side-pot has no Shown hands row, so the test expects 0 of those there and 1 for side-pot.
- review-badge.spec.ts (locked, TASK-9.7) "clicking the badge opens the review…" failed in WebKit about 2 runs in 10 after the move. The records harness had no CSS. Playwright scrolled the badge (y=726) into view, a bot seat moved under the still pointer, and its hover stats panel opened in normal flow and pushed the page down, so the click hit `<html>` (checked with a temporary pointer-event log). The baseline passed 10/10. Fix: `openRecordsHarness` now adds `src/ui/styles.css` as an inline style tag, as table-scenes already does. All 6 specs that use the harness passed 3 times in both browsers (126/126). review-badge and opponent-stats passed 15 times in WebKit (105/105).

## What makes each new test fail (spot-checks run)
- SPEC-01 (10-player fits): any seat, board, pot or bar outside 1280 x 720, overlapping seats, or a seat under the header. Spot-checked: `.table-ring { padding-bottom: 260px }` → fails ("seat 5 … inside 1280 x 720"). It passes on the pre-change code, because the probe already showed 10 seats fit during play.
- SPEC-02 (colours): the pre-change code fails (Leave table not navy, `.seat-line` #a7aeb8). Spot-checked.
- SPEC-03 (no red action button): a red Raise/Bet. Spot-checked: `.action-bar button:last-child { background: #d7262e }` → fails. It passes on the pre-change code (TASK-3.2 A-3 already neutral).
- SPEC-04 (result on the felt): the pre-change markup and CSS fail ("shown-hands: on the felt"). Spot-checked.
- SPEC-05 (review fits, width kept): the pre-change code fails (page taller than 720, table narrows from 1008 to 816 px). Spot-checked.
- SPEC-06 (side-pot result + Deal next): the pre-change code fails (result at y=657-826). Spot-checked.
- SPEC-08 (unit): fails if HandResult is outside `.table-felt` or before the pot line. The locked markup tests (table-display, hand-result, side-pots, review-panel, bust-dialog) still pass.

## Commands
- `npx playwright test e2e/branded-table.spec.ts` → 12 passed (Chromium + WebKit).
- SPEC-07 grep command → OK. No `?? ''` left in any shared `checkOrCall`.
- `npm run format`, `npm run lint` → clean. `npm run typecheck` → clean.
- `npm test` → 391 files passed, 11 skipped; 1666 tests passed, 62 skipped.
- `npm run e2e` (full) → 499 passed, 21 skipped, 0 failed. The first full run had the 1 WebKit review-badge failure above, which is now fixed.
