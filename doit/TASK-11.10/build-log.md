## BUILD (TASK-11.10)
- Edited locked `e2e/statistics-style.spec.ts` lines 125-129 first, with the Edit tool, exactly as spec §5 (D-2). Diff touches only those lines.
- Implemented `STYLE_SIZE_ORDER`, `STYLE_NO_HANDS`, `windowBlock`, `styleBlocks`; removed `choose-size`/`STYLE_CHOOSE_SIZE`; All builds per-size blocks via `filterTrendData` (D-1); `StyleBlockView` wrapper; `.stats-style-block` CSS; docs.
- Tests: new `tests/support/style-expect.ts`, `tests/stats/style-by-size.acceptance.test.tsx` (3 tests), SPEC-04 cases in `tests/stats/trends.test.ts`, new `e2e/statistics-style-sizes.spec.ts`.
- `npx vitest run tests/stats/style-by-size.acceptance.test.tsx tests/stats/trends.test.ts`: 23 passed.
- `npx playwright test` (judge's e2e set: style-sizes, style, statistics, filters, g2-verdict, back-focus): 24 passed (Chromium + WebKit).
- `npm run lint`: pass. `npm run typecheck`: pass. `npm test`: 447 files passed / 11 skipped; 1857 tests passed / 68 skipped; coverage all files 90.81% stmts.
- Gate run 1 failed only because it started `npm test` while my own `npm test` held the coverage directory lock (Vitest "reports directory already in use"); my run then finished with exit 0. No other run of mine is still going.
