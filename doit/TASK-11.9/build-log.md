# Build log — TASK-11.9

## BUILD
- Implemented `finishes` in `trendData()`/`filterTrendData`, `sitAndGoRows` in `statisticsView` (rows use each
  point's own hand list, so Day grouping counts a midnight-spanning sit-and-go on its last hand's day), the third
  card in `StatisticsScreen`, CSS, docs, the `cloneSitAndGo` fixture and the SPEC-01..08 tests.
- `npx vitest run tests/stats tests/storage tests/ui` before test updates: 1 expected failure (trend-data `:41`, new key), then fixed.
- `npx vitest run` new files: sit-and-go-results 5/5, sit-and-go-results-3000 1/1 (~0.5 s), trend-data 3/3.
- `npm run e2e -- e2e/statistics-sit-and-go.spec.ts`: 2 passed (Chromium, WebKit).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 378 files passed / 11 skipped; 1642 tests passed / 62 skipped; coverage all files 92.66% statements.
- Line count is above the 650 budget (~780, warn band) mostly from the three new test files.
