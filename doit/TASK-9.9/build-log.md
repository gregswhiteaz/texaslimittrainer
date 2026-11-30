## BUILD (2026-11-30)
- `storedReviewEntries` sets optional `approximateLabel` / `shortStackNote` from each decision's view; `ReviewPanel` renders `data-part="approximate"` after moves and `data-part="short-stack"` after the explanation; CSS per D-2.
- New fixture `raiseThenFold`, four harness review scenes, Vitest acceptance + unit tests, Playwright spec (layout at 1280x720 only, default and wide fonts).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 444 files passed, 11 skipped; 1836 tests passed, 68 skipped (exit 0, coverage thresholds held).
- `npx playwright test e2e/review-labels.spec.ts e2e/review.spec.ts e2e/review-numbers.spec.ts e2e/review-hinted.spec.ts e2e/review-header.spec.ts e2e/sit-and-go-chips.spec.ts e2e/hint-labels.spec.ts`: 28 passed (Chromium and WebKit).
- No existing test edited; no new dependency.
