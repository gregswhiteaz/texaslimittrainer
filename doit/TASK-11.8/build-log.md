## Build (BUILD mode)
- Implemented `styleRows`/`inRangeCount`/`RANGE_LABEL_KEYS` (healthy-ranges.ts), new `src/stats/style-summary.ts`, `TrendHand.style` + `StatisticsView.style` (trends.ts), the `StyleStats` section (StatisticsScreen.tsx) with `.stats-style*` CSS, ReportScreen uses `RANGE_LABEL_KEYS`, storyboard and docs updated.
- Tests: new `tests/stats/style-summary.acceptance.test.tsx` (7 passed), SPEC-08 case + `:777` edit in `tests/stats/trends.test.ts` (17 passed), new `e2e/statistics-style.spec.ts` (4 passed, Chromium + WebKit).
- `npx playwright test` on statistics, statistics-bb100, statistics-sit-and-go, statistics-lineup, back-focus, play-money, report-style: 24 passed.
- `npm run format`; `npm run lint`: clean; `npm run typecheck`: clean; `npm test` (coverage): exit 0, thresholds held (style-summary.ts 100% lines); `npx vitest run`: 445 files passed / 11 skipped, 1844 tests passed / 68 skipped.
- No locked test edited; no blocked.json.
