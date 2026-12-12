# Changes — TASK-15.3

- `e2e/check-panel-modes.spec.ts` — new parameterised journey (cash/Sit & Go x Rapid/Realistic, Chromium and WebKit): hand #1 panel at once and 1.0 s, hand #2 hint then Fold shows the panel, hand #3 Leave table shows none; axe in the Sit & Go Realistic case; same-origin requests (SPEC-01, SPEC-02, SPEC-03, SPEC-07).
- `tests/table/check-panel-modes.acceptance.test.ts` — new: a hinted Correct lone fold is graded and shown the same as an unhinted one; a Leave-table fold requests no grade (SPEC-04, SPEC-05).
- `tests/ui/check-panel-stale.acceptance.test.tsx` — new: `Table` with a mocked `useTableSession`; a grade for a hand no longer on screen shows no panel (SPEC-06).
- `docs/ui/review.md` — "Check panel (TASK-15.1)" section: paragraph on modes, speeds, hints, Leave table and the stale-hand guard (SPEC-09).

No production code change; no new dependency; no `package.json` change.
