# TASK-3.29 changes

- `src/ui/styles.css` — crowded-table (9–10 seats) result rules: the felt pins the board (flex-start, 64 px top padding, 6 px gap) once a result shows; the result is a 330 x 136 px scrolling window with 6 px padding and an always-visible 6 px `::-webkit-scrollbar` (SPEC-01..04, D-1).
- `src/ui/table/Table.tsx` — `data-crowded` on `.table-ring` when the table has 9 or more seats; `HandResult` takes `scrolls` (crowded and ≥ 4 Pot winners + Winners + Shown hands rows) and sets `tabIndex={0}` then (D-2, A-3).
- `tests/support/table-scenarios.ts` — the check/call loop of `TEN_SEAT_SHOWDOWN` is shared as `checkDown`; new `checkdownTable` builder (fixed deck, optional stacks and opening bot moves, asserts row counts) and scenes `TEN_SEAT_NINE_ROWS`, `NINE_SEAT_EIGHT_ROWS`, `TEN_SEAT_SIDE_POT`.
- `e2e/support/table-scenes.tsx` — registers `ten-seat-nine-rows`, `ten-seat-side-pot`, `nine-seat-eight-rows` as held scenes.
- `e2e/support/table-harness-bundle.ts` — adds the three scene names to `TableScene`.
- `e2e/crowded-result.spec.ts` — new acceptance spec (SPEC-01, 02, 03, 04, 06), each under default, wide and mono fonts where the spec asks.

No new dependencies.
