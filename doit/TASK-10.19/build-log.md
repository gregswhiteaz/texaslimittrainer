# Build log: TASK-10.19

## BUILD
- Grouped the Report's amounts and counts (`signedDollars`, `signedTenths`, `reportView`, `rateTiles`, `hintTile`, `timeTiles`), the `leakEvidence` counts, and Game Config's stake and buy-in, all through `src/table/money.ts`.
- Re-pins: `e2e/report-time.spec.ts:168` `'1000'` -> `'1,000'`; `tests/table/session-report-errors.test.ts:76` `'1500'` -> `'1,500'`. No other existing test needed changes.
- New tests: `tests/table/session-report-grouping.test.ts`, `tests/ui/report-money.acceptance.test.tsx`, `tests/ui/game-config-money.acceptance.test.tsx`, `tests/ui/statistics-money.acceptance.test.tsx`, `e2e/report-money.spec.ts`.
- `npm test`: 496 files passed, 12 skipped; 1959 tests passed, 69 skipped. Lint, typecheck and format are clean.
- Playwright (Chromium and WebKit): report-money + report-time 8/8 passed (the 1280x720 fit check passes with default and wide fonts). realistic-pace, speed-choice, table-speed, report-*, session-report and statistics*: 90 passed, 6 slow-gated skips. With TLH_SLOW_TESTS=1, realistic-pace + statistics-speed: 8 passed, 2 skipped (Chromium-only tests on WebKit). No game-config* e2e spec exists.
- SPEC-08 greps: no `$${` in session-report.ts or GameConfigScreen.tsx, and no ungrouped evidence template in leaks.ts.
- Gate run 2 failed only because it hit a coverage-directory lock while a local `npm test` was running at the same time. This was not a test failure.
