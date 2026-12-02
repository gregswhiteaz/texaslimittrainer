# Build log: TASK-13.11

## BUILD (2026-12-02)
- Added `e2e/support/a11y-sweep.ts` (`checkState`, `sweptScreenIds`, `pageTexts`), `e2e/a11y-sweep.spec.ts`
  (6 tests, 24 real states + 2 fixtures), `tests/ci/a11y-sweep.acceptance.test.ts`, `docs/ui/accessibility.md`,
  and the `e2e/support/screen-list.ts` comment. No `src/` change.
- `checkState` attaches the axe error as `cause` (lint rule `preserve-caught-error`), so the fixture tests assert
  the exact text with `rejects.toHaveProperty('message', …)` (`toThrow(new Error(…))` also compares the cause).
- `npx vitest run tests/ci/a11y-sweep.acceptance.test.ts`: 1 passed.
- `npx playwright test e2e/a11y-sweep.spec.ts`: 12 passed (both browsers, 13 s).
- `npx playwright test e2e/a11y-sweep.spec.ts --repeat-each=3`: 36 passed (23 s), run twice (before and after
  the fixture-assertion change).
- `npm run lint`, `npm run typecheck`: clean. `npm run format` run.
- `npm test`: exit 0, 515 files passed / 12 skipped; 2035 tests passed / 69 skipped.
- `npm run e2e`: 834 passed, 44 skipped (3.0 min).
- `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts`
  (both browsers): 25 passed, 1 skipped (7.9 min).
- First gate run collided with that slow run on port 4173 (not a code failure); rerun after it exited.
