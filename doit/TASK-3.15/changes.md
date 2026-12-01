# Changes: TASK-3.15

- `src/table/session.ts` — new `withSpeed(table, speed)`: the table with `config.speed` replaced (same table when unchanged).
- `src/table/session-record.ts` — doc comment on `SessionRecord.config`: speed is the one the session plays at (A-5).
- `src/ui/speed-labels.ts` — new: shared `SPEED_LABELS` (Game Config and Table).
- `src/ui/config/GameConfigScreen.tsx` — imports `SPEED_LABELS` from the shared module.
- `src/ui/table/useTableSession.ts` — returns `setSpeed(speed)` (`setTable(withSpeed)`, no-op while leaving); doc comment.
- `src/ui/table/Table.tsx` — `TableViewProps.onSpeedChange`; Speed radiogroup at the start of the header actions (disabled while leaving); `Table` passes `setSpeed`.
- `src/ui/styles.css` — `.table-speed` styles (44 px labels, checked border); header actions wrap.
- `tests/table/table-speed.test.ts` — new unit tests (SPEC-01, SPEC-02).
- `tests/ui/table-speed.acceptance.test.tsx` — new markup test (SPEC-03).
- `e2e/table-speed.spec.ts` — new paused-clock Playwright tests (SPEC-04, SPEC-05, SPEC-06).
- `tests/ui/table.acceptance.test.tsx` — locked edit (D-4): strip the Speed radiogroup before the "no other control" check.
- `e2e/table.spec.ts` — locked edit (D-4): `expectNoBuyInControl` allows exactly the 2 Speed radios; select/textarea/a stay 0.

No new dependencies.
