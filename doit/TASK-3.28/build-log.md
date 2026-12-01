# TASK-3.28 build log

## BUILD
- Wrote `e2e/result-lines.spec.ts` (SPEC-01..03; scenes × default/wide/mono fonts) first. On the old CSS: SPEC-01 and SPEC-02 failed in Chromium and WebKit ("Ben wins $16" lines: 3; "Quin wins $15,000" lines: 3); SPEC-03 passed (fit was already fine).
- `src/ui/styles.css`: band always a column (gap 4px), title line-height 16px, removed the `:has(Pot winners)` rule, Winners/Shown items are a 2-column grid (nowrap text column, cards spanning both lines, separator hidden). Pot winners rules unchanged.
- `e2e/side-pot-result.spec.ts` (unlocked by orchestrator): only the single-pot test renamed and its assertion changed to title bottom ≤ Winners top + 0.5 (SPEC-04). The old test failed on the new CSS as expected (315 vs < 311).
- Commands:
  - `npx playwright test e2e/result-lines.spec.ts e2e/side-pot-result.spec.ts e2e/branded-table.spec.ts e2e/showdown-shown.spec.ts e2e/side-pots.spec.ts`: 28 passed.
  - `npm run format`, `npm run lint`: clean. `npm run typecheck`: 0 errors.
  - `npm test`: 1678 passed, 62 skipped (1740).
  - `npm run e2e` (full): 519 passed, 21 skipped.
  - SPEC-05 `git diff --quiet main -- <locked files>`: identical.
- Gate run 1: `tests/engine/bet-cap.acceptance.test.ts` AC#4 timed out (60 s), because it ran while my full e2e was using the machine (it is unrelated to CSS and passed in my own `npm test` run). The 38 `shot-*.png` / `w-*.png` files in the repo root were spec-phase scratch from 07:23 that the spec commit had tracked by mistake. I deleted them (listed in changes.md) because the task says to leave no screenshots in the repo.
