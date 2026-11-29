# TASK-4.5 changes

- `src/table/table-view.ts` — `BetSide`, `betSide(slot, count)` (A-2) and `SeatView.betSide`.
- `src/ui/table/TableArt.tsx` — new `SeatChips` (bet / won marker: `ChipStack` + aria-hidden `chip-amount`).
- `src/ui/table/Table.tsx` — `SeatMarkers` renders the screen-reader street text (D-3), the bet marker and the won marker (from `handResultView(...).winners`); `TableView` builds the `won` map and passes it with the stakes to each `Seat`.
- `src/ui/styles.css` — `.seat-chips` placement per side, won pill (A-3, A-6), 1 x 1 px street text inside `.visually-hidden`; removed the TASK-4.4 `.seat-street` wrapper rules.
- `tests/support/table-scenarios.ts` — `AVA_TURN_FOLD_OUT_HISTORY`, `AVA_TURN_FOLD_OUT`, `SIX_SEAT_LIMPED`, `TEN_SEAT_LIMPED`.
- `e2e/support/table-scenes.tsx` — scenes `six-seat-bets`, `ten-seat-bets`, `kings-showdown`.
- `e2e/support/table-harness-bundle.ts` — the three scene names added to `TableScene`.
- `tests/ui/table-copy.ts` — `'chip-amount': ['{amount}']`, required in the preflop, flop, showdown and bust scenes.
- `tests/ui/seat-chips.acceptance.test.tsx` — new acceptance: SPEC-01..08.
- `e2e/seat-chips.spec.ts` — new Playwright acceptance (Chromium and WebKit): SPEC-01, 02, 05, 07, 08, 09, 11.
- `tests/table/bet-side.test.ts` — new unit test: SPEC-10.
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-darwin.png` — regenerated macOS baseline (awaiting the user's review, D-2).
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-darwin.png` — regenerated macOS baseline (awaiting the user's review, D-2).

No new dependencies. The two `-linux` baselines are left for the orchestrator (Visual workflow, D-2).
- `doit/TASK-4.5/build-log.md` — build log.

- e2e/table.visual.spec.ts-snapshots/table-preflop-{chromium,webkit}-linux.png — Linux baselines regenerated, committed unchanged by the orchestrator from Visual run 46305333940 (update=true) artifact.
