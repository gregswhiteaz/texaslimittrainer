# TASK-4.5 build log

## BUILD
- `betSide` / `SeatView.betSide` (A-2 rule unchanged: 6-max [above, right, right, below, left, left], 10-max per §5).
- `SeatChips` in TableArt; `SeatMarkers` renders D-3 screen-reader street text, the bet marker and the won marker
  (`handResultView(...).winners` → `won` map in `TableView`).
- CSS: `.seat-chips` per side, won pill, `.seat-street` rules removed.
- Deviations (layout, recorded here per A-2 / A-3, both reversible):
  - `above` (user seat) bet marker sits 12 px above the seat instead of 6 px so it clears the "To act" badge
    (which sticks 11 px out of the seat's top edge) when the user is to act with chips in.
  - Won pill: side seats keep the A-3 top-left corner. The top seat (`below`) and the user seat (`above`) put it
    just left of the seat, vertically centred, because SPEC-09 failed otherwise: the 6-max top seat's corner
    reached `.table-header` (kings-showdown), its bottom edge reached the board in side-pot-showdown, and the user
    seat's corner hit the result band (side-pot-showdown). To allow this the won marker also carries
    `data-side` (the seat's bet side); the spec's interface note said data-side only for `bet`.
  - The inner `[data-part="street"]` gets `display: block; width/height: 1px; overflow: hidden` inside
    `.visually-hidden` so its own box is 1 x 1 px (SPEC-08; an inline child of `.visually-hidden` otherwise
    reports its full text width).
- Scenarios `AVA_TURN_FOLD_OUT_HISTORY` (12 states, one per move), `AVA_TURN_FOLD_OUT`, `SIX_SEAT_LIMPED`,
  `TEN_SEAT_LIMPED`; scenes `six-seat-bets`, `ten-seat-bets`, `kings-showdown`; copy entry `chip-amount`.
- Baselines: `npx playwright test e2e/table.visual.spec.ts --update-snapshots=all` → only the two
  `table-preflop-*-darwin.png` files changed (card and Linux baselines untouched). Linux ones: orchestrator (D-2).

Commands:
- `npx vitest run tests/table/bet-side.test.ts tests/ui/seat-chips.acceptance.test.tsx` → 9 passed.
- `npx playwright test e2e/seat-chips.spec.ts` → 12 passed (6 tests x Chromium, WebKit), fonts default/wide/mono.
- `npm run lint` → clean; `npm run typecheck` → clean; `npm run format` → no changes after.
- `npm test` → 407 files passed, 11 skipped (coverage thresholds held).
- `npm run e2e` → 569 passed, 21 skipped.
