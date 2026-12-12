# Changes: TASK-15.1

- `src/table/check-panel.ts` (new): `CHECK_PANEL_MS` (1000) and the pure rule `showsCheckPanel(index, decision)`.
- `src/table/decision-grades.ts`: `requestNewGrades` takes an optional `onGraded(index, entry)`, called once when each newly requested grade fulfils (never on rejection or for a retry).
- `src/ui/table/useTableSession.ts`: new `onDecisionGraded(handNumber, index, entry)` option, read through a ref and fed from `onGraded`.
- `src/ui/table/useCheckPanel.ts` (new): the panel's 1.0 s visibility timer (`show()` restarts it; cleared on unmount).
- `src/ui/table/CheckPanel.tsx` (new): the aria-hidden panel markup with an unfocusable SVG check.
- `src/ui/table/Table.tsx`: `TableView` `checkPanel` prop (panel as last child of `.table-felt`); `Table` wires `useCheckPanel` and `onDecisionGraded` with the stale-hand guard (A-7).
- `src/ui/styles.css`: `.table-felt { position: relative }` and the `.check-panel` rules (D-2).
- `tests/table/check-panel.acceptance.test.ts` (new): SPEC-02, SPEC-03.
- `tests/table/decision-grades.test.ts`: SPEC-04 test added.
- `tests/ui/check-panel.acceptance.test.tsx` (new): SPEC-05, SPEC-06.
- `e2e/check-panel.spec.ts` (new): the story journey, SPEC-01, SPEC-07..SPEC-11.
- `docs/ui/review.md`: "Check panel (TASK-15.1)" section and the lone-fold table row note.
- `doit/TASK-15.1/changes.md`, `doit/TASK-15.1/build-log.md`: work records.

No new dependencies.
