# Changes: TASK-3.16

- `src/ui/table/Table.tsx` — `<HandResult>` renders inside `.table-felt`, after the pot line (D-4).
- `src/ui/styles.css` — D-2 layout (`.table-screen` always 1280 px max with 8 px side padding, `.table-main` `flex: 0 1 832px`, `:has(.review-panel)` switch removed); D-3 `.table-screen > h1` visually hidden; D-4 ring/felt sizes and the result band on the felt with the A-5 row sizes; Deal next hand / review badge 8 px top margin; D-5 review panel `max-height` + `overflow-y: auto`; D-6 navy Home/Leave table, silver `.seat-line`.
- `e2e/support/table-locators.ts` — shared table locators and helpers (D-7): `tableSection`, `yourActions`, `enabledActions`, `handOver`, `winnerLines`, `header`, `seatItems`, `actionCount`, `nextTurn`, `nextTurnPaused`, `clickAction`, `checkOrCall` (no `?? ''`), `box`, `expectSeatsFit(page, count = 6)`.
- `e2e/support/paused-clock.ts` — `installPausedClock`, `runFor1000`, `slices`, `slicesUntil` (D-7).
- `e2e/support/table-harness-bundle.ts` — `countReplayDraws` init script and `replayDraws(page)` (D-7); `side-pot-held` and `split-side-pot-held` scene names; `openRecordsHarness` adds the app's `src/ui/styles.css` as an inline style tag (see build-log: the unstyled harness made review-badge.spec.ts flaky in WebKit once the result moved onto the felt).
- `e2e/support/table-scenes.tsx` — scenes `side-pot-held` and `split-side-pot-held`: the side-pot showdowns with a closed held review, so Deal next hand shows (SPEC-06).
- `e2e/branded-table.spec.ts` — new acceptance spec (SPEC-01..06).
- `tests/ui/felt-result.test.tsx` — new unit test (SPEC-08).
- `e2e/table.spec.ts` — locked edit (D-7): helpers imported from e2e/support; `?? ''` fallback gone.
- `e2e/action-bar.spec.ts` — locked edit (D-7): helpers imported from e2e/support.
- `e2e/table-display.spec.ts` — locked edit (D-7): helpers imported; `__tableDisplayDraws` reads become `replayDraws(page)`.
- `e2e/next-hand.spec.ts` — locked edit (D-7): helpers imported; `draws` is `replayDraws`.
- `e2e/review.spec.ts` — locked edit (D-7): helpers imported; "TASK-3.16 moves them" comment removed.
- `e2e/home.spec.ts` — locked edit (D-7): `countReplayDraws` / `replayDraws` imported; `__replayDraws` global declaration removed.
- `src/table/table-view.ts` — FIX 1: `slotPosition` uses tuned slot angles for 8-10 seats (wider gap beside the user seat, top seat at least 10% down) so capped seats can't overlap; 2-7 seats unchanged.
- `src/ui/styles.css` — FIX 1: bot seats capped at 190 px wide with fixed line heights (style text ellipsised before the stack); the user seat capped at 312 px with name and position on separate lines.
- `tests/table/seat-slots.test.ts` — FIX 1: unit test that seats at their CSS size caps stay at least 8 px apart at 2-10 seats, the 10-seat top seat clears the header, and crowded tables are mirrored.

No new dependencies.
