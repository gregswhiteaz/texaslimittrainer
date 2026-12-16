## BUILD (TASK-18.3)

- Extracted `callOdds(view)` from `recommendPostflop` (pure refactor); added `bluffCheckTip` + optional
  `StoredReviewEntry.bluffCheck` in `src/table/review.ts`; panel line `<p data-part="bluff-check">` after the
  explanation; CSS shares the explanation rule.
- Test support: `sitAndGoTableAfter`, `REVIEW_BLUFF_CHECK`, `REVIEW_BEN_VALUE_CALLED`; scene `'review-bluff-check'`.
- Tests: `tests/table/bluff-check.acceptance.test.ts` (7), `tests/table/bluff-check.test.ts` (3),
  `tests/ui/review-bluff-check.acceptance.test.tsx` (1); additive `e2e/a11y-sweep.spec.ts` test
  "Hand Review with a bluff-catching tip" (axe `table:review-bluff-check`), no existing assertion changed.
- Docs: `docs/ui/review.md` "Bluff check tip (TASK-18.3)" section + `bluff-check` row.
- Commands (one at a time, foreground):
  - `npm run format`, `npm run lint`, `npm run typecheck` — clean.
  - `npm test` — exit 0; 577 files passed, 12 skipped; 2312 tests passed, 77 skipped; coverage All files 91.47 % stmts /
    91.55 % branches.
  - `npx playwright test e2e/a11y-sweep.spec.ts -g "bluff-catching tip"` — 2 passed (Chromium, WebKit).
  - `npm run e2e` — exit 0; 908 passed, 48 skipped, 0 failed.
  - SPEC-13 `git diff --quiet main -- src/table/hand-record.ts src/storage src/workers src/bots src/playtest package.json .github` — unchanged.
- No locked-test re-pins needed; no blocked.json.
