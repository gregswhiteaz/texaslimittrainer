# Changes: TASK-3.19

- `src/table/money.ts`: new. `AmountUnit`, `groupDigits` (regex on `String(n)`, never reads the locale), `dollars`, `chips`, `amountText`, `amountUnit(config)` (D-1, D-2, D-4).
- `src/table/table-view.ts`: `limitsText` via `amountText`. `lastActionText(record, unit = 'dollars')`, `potLines(view, handOver, unit = 'dollars')`, `actionLine` passes the unit. `TableViewModel.unit` added.
- `src/table/action-bar.ts`: `AmountUnit` moved to `money.ts` and re-exported. `actionLabel` uses `amountText`, `userActionBar` uses `amountUnit`. The old "no thousands separator" comment is removed.
- `src/table/hint.ts`: the unit comes from `amountUnit(table.config)`.
- `src/table/hand-result.ts`: `winText` and `potText` use `amountText` in the table's unit, so sit-and-go win text has no `$`.
- `src/table/review.ts`: `resultText` uses `dollars`.
- `src/ui/table/Table.tsx`: seat stacks (both seat kinds), "This street" and `Pot` use `amountText(n, model.unit)`. `Seat` and `SeatMarkers` get a `unit` prop.
- `src/ui/table/BustDialog.tsx`: `Rebuy for ${dollars(amount)}`.
- `src/stats/trends.ts`: `countText` delegates to `groupDigits`.
- `tests/support/table-scenarios.ts`: `BIG_POT`, `BIG_BLIND_999`, `SIT_AND_GO_DEALT`, plus a local `stakedTable` builder.
- `e2e/support/table-scenes.tsx`, `e2e/support/table-harness-bundle.ts`: register scenes `big-pot`, `big-blind-999`, `sit-and-go-dealt`.
- `tests/table/money.test.ts`: new unit tests (SPEC-04, SPEC-05); SPEC-04 locale check stubs `Number.prototype.toLocaleString` and `Intl.NumberFormat` to German output (restored in afterEach).
- `tests/ui/money-format.acceptance.test.tsx`: new (SPEC-01, SPEC-02, SPEC-03).
- `tests/ui/table-copy.ts`: new English copy list fixture (`TABLE_COPY`, `copyPattern`, `SCENE_COPY`).
- `tests/ui/english-copy.acceptance.test.tsx`: new (SPEC-06, SPEC-07).
- `e2e/money-format.spec.ts`: new (SPEC-08).
- `e2e/game-type-choice.spec.ts`: locked edit (Q-1 = a), line 95 only: `toContainText('1500')` changed to `toHaveText('1,500')`.
- `tests/table/action-bar-limits.acceptance.test.ts`: locked edit (Q-2 = a, owner TASK-3.7), line 57 only: the oracle's chip amounts now group digits with its own regex (`String(amount).replace(/\B(?=(\d{3})+$)/g, ',')`), so it expects `Raise to 1,200` (D-4). The check stays exact.

No new dependencies.
