# TASK-9.9 changes

- `src/table/review.ts` — `StoredReviewEntry` gains optional `approximateLabel` and `shortStackNote`, set in `storedReviewEntries` from each decision's view with `approximateLabel(view.players.length)` / `shortStackNote(view)`, only when present (D-1, A-2).
- `src/ui/table/ReviewPanel.tsx` — renders `<p data-part="approximate">` after the moves line and `<p data-part="short-stack">` after the explanation (D-2).
- `src/ui/styles.css` — styles for the two review-entry parts (hint card colours and sizes, D-2).
- `tests/support/table-scenarios.ts` — new fixture `raiseThenFold(start)` (A-4).
- `tests/ui/review-labels.acceptance.test.tsx` — Vitest acceptance test, SPEC-01..SPEC-04.
- `tests/table/review-labels.test.ts` — unit test, SPEC-05, SPEC-06.
- `e2e/support/table-scenes.tsx` — four lazy review scenes (`five-seat-review`, `six-seat-review`, `eight-seat-review`, `short-stack-review`) with an in-page review.
- `e2e/support/table-harness-bundle.ts` — the four scene names in `TableScene`.
- `e2e/review-labels.spec.ts` — Playwright spec, SPEC-07, SPEC-08.

No new dependencies.
