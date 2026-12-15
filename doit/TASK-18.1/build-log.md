## Build 1 (BUILD mode)
- Added `missedDrawKind` (ranges.ts), `BluffLabel`/`bluffLabels` (review.ts), `bluffs` prop in ReviewPanel, `bluffs` in Table `reviewHeader`, `.review-bluff` CSS, three test scenes, `'review-bluff'` table scene, docs section.
- Tests: `tests/table/bluff-labels.acceptance.test.ts` (6, SPEC-01/02/04/05/06/07), `tests/ui/review-bluff.acceptance.test.tsx` (2, SPEC-08/09), unit `missedDrawKind names a missed river draw and nothing else` (SPEC-03), `e2e/review-bluff.spec.ts` (SPEC-10), one additive test `'Hand Review with a bluff label'` in `e2e/a11y-sweep.spec.ts` (SPEC-11; unlocked by orchestrator under TASK-13.11). No other locked test edited.
- `npm run format`, `npm run lint`, `npm run typecheck`: pass.
- `npm run e2e -- e2e/review-bluff.spec.ts e2e/a11y-sweep.spec.ts`: 16 passed (Chromium + WebKit).
- `npm run e2e`: 904 passed, 48 skipped.
- `npm test`: 547 files passed / 12 skipped; 2161 tests passed / 69 skipped (exit 0). The first gate run failed with playtest timeouts only because it overlapped my full e2e run (CPU contention); an isolated re-run passed.
- `npm run test:slow`: 133 passed, 1 failed — only `tests/playtest/check-styles-three-seats.acceptance.test.ts` (expected, TASK-16.7; not edited).
- SPEC-14: `git diff --name-only 95a71ff5 -- src/bots src/playtest src/storage src/table/hand-record.ts src/table/session.ts package.json .github` prints nothing.
