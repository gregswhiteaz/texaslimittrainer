## BUILD (TASK-5.11)
- Added `withLeftFinishingPosition` (session-record.ts) and applied it in hand-store `ended()` (record + report in the same strict transaction). No locked test needed editing.
- Tests: unit SPEC-05, storage acceptance SPEC-01..04, e2e SPEC-06/07. Pinned words for SPEC-07 found with a scratch vitest script in the session scratchpad (deleted): [1, 1, 2, 3] — user folds, seat 6 raises and wins at showdown, seat 4 busts → 2nd of 6.
- `npm run format` ok; `npm run lint` 0 problems; `npm run typecheck` 0 errors.
- `npm test`: 425 files passed / 11 skipped; 1767 tests passed / 66 skipped; coverage thresholds hold.
- `npx vitest run tests/golden`: 7 files, 300 tests passed.
- `npx playwright test`: 607 passed, 21 skipped (Chromium + WebKit); `e2e/sit-and-go-leave.spec.ts` 4/4.
