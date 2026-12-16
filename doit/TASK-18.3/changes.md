# Changes: TASK-18.3

- `src/advice/postflop.ts` — extracted the owed / call amount / pot computation of `recommendPostflop` into exported pure `callOdds(view)` (+ `CallOdds`); `recommendPostflop` calls it (identical numbers, D-1).
- `src/table/review.ts` — new exported `bluffCheckTip(view, action, names, unit)`; optional `StoredReviewEntry.bluffCheck` set by `storedReviewEntries` (display time only, D-2).
- `src/ui/table/ReviewPanel.tsx` — renders `<p data-part="bluff-check">` directly after the explanation (D-4).
- `src/ui/styles.css` — the tip shares the explanation's rule (D-4).
- `tests/support/table-scenarios.ts` — `sitAndGoTableAfter(level, fixed, moves)`, `REVIEW_BLUFF_CHECK` (AC#1 hand), `REVIEW_BEN_VALUE_CALLED` (AC#8 value hand).
- `e2e/support/table-scenes.tsx` — scene `'review-bluff-check'`, added to `REVIEW_SCENES`.
- `e2e/support/table-harness-bundle.ts` — `'review-bluff-check'` in the `TableScene` union.
- `e2e/a11y-sweep.spec.ts` — additive test `Hand Review with a bluff-catching tip` with axe state `table:review-bluff-check` (unlocked under TASK-13.11, additive only; no existing assertion changed) (SPEC-09).
- `tests/table/bluff-check.acceptance.test.ts` — new acceptance tests SPEC-01..06, SPEC-08.
- `tests/table/bluff-check.test.ts` — new unit tests SPEC-10..12.
- `tests/ui/review-bluff-check.acceptance.test.tsx` — new acceptance test SPEC-07.
- `docs/ui/review.md` — "Bluff check tip (TASK-18.3)" section, `bluff-check` row in "What an entry shows", title lists TASK-18.3 (SPEC-14).

No new dependencies.
