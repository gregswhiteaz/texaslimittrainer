## BUILD — TASK-15.3

- Added `tests/table/check-panel-modes.acceptance.test.ts` (SPEC-04, SPEC-05) and `tests/ui/check-panel-stale.acceptance.test.tsx` (SPEC-06; `useTableSession` mocked; reduced motion stubbed as in `tests/ui/banter-cap.acceptance.test.tsx` because happy-dom rejects cancelled Web Animations).
- Mutation check for SPEC-06: replacing `handNumber === shownHand.current` in `Table.tsx:837` made the test fail (expected 1 to be 0). Restored. `git diff main -- src/` is empty.
- Added `e2e/check-panel-modes.spec.ts` (SPEC-01/02/03/07): 4 cases x 2 browsers. A-1 held: words [664, 1, 2, 3] with the default seating dealt the expected cards in every case, so no TAG line-up was needed. The window global is `__panelModes` because `__panel` clashes with the locked `e2e/check-panel.spec.ts` in tsc.
- Added the paragraph to the "Check panel (TASK-15.1)" section of `docs/ui/review.md` (SPEC-09).
- Commands: `npx playwright test e2e/check-panel-modes.spec.ts` → 8 passed. `npm run format`, `npm run lint` → clean. `npm run typecheck` → clean. `npm test` → 534 files passed, 12 skipped; 2089 tests passed, 69 skipped; exit 0 (ci-shards weight check passed, no weight entry needed). `npm run e2e` → 893 passed, 47 skipped, exit 0.
- No production code change, no new dependency. Story doc publishing to Backlog.md (SPEC-09's second half) is left to the orchestrator's docs step.
