# Changes — TASK-5.3

- `src/table/review.ts` — `resultText`, `reviewSummary` and `storedReviewEntries` take an optional `unit: AmountUnit` (default `'dollars'`); move texts and result text use it (`amountText` replaces `dollars`).
- `src/ui/table/Table.tsx` — `reviewHeader` passes `amountUnit(table.config)` to `reviewSummary`; `Table` keeps a `unitRef` synced from `table.config` and `onHandGraded` passes it to `storedReviewEntries` (A-5).
- `tests/support/table-scenarios.ts` — new `flopBetTable(game)` / `flopBetFinished(game)` scenarios; the user-move loop of `userTableAfter` extracted into a private `playUserMoves` so both use it.
- `tests/table/money.test.ts` — SPEC-07 unit test: review text uses the given unit and defaults to dollars.
- `tests/ui/sit-and-go-chips.acceptance.test.tsx` — new: SPEC-01..04 (sit-and-go) and SPEC-06 (cash).
- `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` — new: SPEC-05 seeded 50-hand sweep.
- `e2e/sit-and-go-chips.spec.ts` — new: SPEC-08 browser flow (Chromium, WebKit, axe, same-origin).

No new dependencies.
