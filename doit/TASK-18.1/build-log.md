## Build 1 (BUILD mode)
- Added `missedDrawKind` (ranges.ts), `BluffLabel`/`bluffLabels` (review.ts), `bluffs` prop in ReviewPanel, `bluffs` in Table `reviewHeader`, `.review-bluff` CSS, three test scenes, `'review-bluff'` table scene, docs section.
- Tests: `tests/table/bluff-labels.acceptance.test.ts` (6, SPEC-01/02/04/05/06/07), `tests/ui/review-bluff.acceptance.test.tsx` (2, SPEC-08/09), unit `missedDrawKind names a missed river draw and nothing else` (SPEC-03), `e2e/review-bluff.spec.ts` (SPEC-10), one additive test `'Hand Review with a bluff label'` in `e2e/a11y-sweep.spec.ts` (SPEC-11; unlocked by orchestrator under TASK-13.11). No other locked test edited.
- `npm run format`, `npm run lint`, `npm run typecheck`: pass.
- `npm run e2e -- e2e/review-bluff.spec.ts e2e/a11y-sweep.spec.ts`: 16 passed (Chromium + WebKit).
- `npm run e2e`: 904 passed, 48 skipped.
- `npm test`: 547 files passed / 12 skipped; 2161 tests passed / 69 skipped (exit 0). The first gate run failed with playtest timeouts only because it overlapped my full e2e run (CPU contention); an isolated re-run passed.
- `npm run test:slow`: 133 passed, 1 failed — only `tests/playtest/check-styles-three-seats.acceptance.test.ts` (expected, TASK-16.7; not edited).
- SPEC-14: `git diff --name-only 95a71ff5 -- src/bots src/playtest src/storage src/table/hand-record.ts src/table/session.ts package.json .github` prints nothing.

## FIX round 1

- Item 1: fixed. Added `'a missed draw that only checked or called the river gets no label'` to `tests/table/bluff-labels.acceptance.test.ts` (Ben's shown Qh9h on Kh7h2c4dJs, river actions replaced by check/check and check/bet/call; plus a control that his own bet alone still labels). Mutation check: with `if (!betRiver) continue;` removed from `bluffLabels`, the new case fails (1 failed | 6 passed); source restored, no diff in `src/`.
- Item 2: no product code changed; no existing assertion touched.
- Item 3 (NIT): left as is. `src/advice/ranges.ts` has no made-flush helper (only an inline `madeFlush` flag inside the outs function), so nothing to reuse.
- Commands: `npx prettier --write` on the test file; eslint, prettier --check, `tsc --noEmit` clean; `npm test` run alone: 547 files passed, 12 skipped; 2162 tests passed, 69 skipped.
