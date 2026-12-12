# Build log: TASK-15.1

## BUILD
- Added `showsCheckPanel`/`CHECK_PANEL_MS`, the `onGraded` hook in `requestNewGrades`, the `onDecisionGraded`
  session option, `useCheckPanel`, `CheckPanel`, the Table wiring (hand-number guard) and the CSS.
- Tests: SPEC-02/03 (`tests/table/check-panel.acceptance.test.ts`, 2 tests; the pinned words `[664, 1, 2, 3]` deal
  7s 2d, 3c 8s, 8h Ac, all Correct, as A-8 states), SPEC-04 (`tests/table/decision-grades.test.ts`, +1 test),
  SPEC-05/06 (`tests/ui/check-panel.acceptance.test.tsx`, 2 tests), e2e journey (`e2e/check-panel.spec.ts`, 1 test x 2
  projects).
- SPEC-03 hands (b) and (d) are not finished by their move strings (others still to act), so the rule is evaluated
  over `table.userDecisions` directly; the decision patterns are the ones the spec names.
- Docs: `docs/ui/review.md` section added.
- Commands: `npm run format` ok; `npm run lint` ok; `npm run typecheck` ok; `npm test` → 524 files passed / 12
  skipped, 2057 tests passed / 69 skipped, coverage thresholds held; `npx playwright test e2e/check-panel.spec.ts`
  plus review-badge, next-hand, a11y-sweep, table, table.visual, responsive-table → 46 passed, 6 skipped.
- SPEC-12 (`npm run e2e:slow` 200-hand check) not run here: opt-in slow check.
- `npm run e2e` (full, both projects) → 871 passed, 47 skipped (opt-in slow checks).
