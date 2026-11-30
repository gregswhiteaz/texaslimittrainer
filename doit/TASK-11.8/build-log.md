## Build (BUILD mode)
- Implemented `styleRows`/`inRangeCount`/`RANGE_LABEL_KEYS` (healthy-ranges.ts), new `src/stats/style-summary.ts`, `TrendHand.style` + `StatisticsView.style` (trends.ts), the `StyleStats` section (StatisticsScreen.tsx) with `.stats-style*` CSS, ReportScreen uses `RANGE_LABEL_KEYS`, storyboard and docs updated.
- Tests: new `tests/stats/style-summary.acceptance.test.tsx` (7 passed), SPEC-08 case + `:777` edit in `tests/stats/trends.test.ts` (17 passed), new `e2e/statistics-style.spec.ts` (4 passed, Chromium + WebKit).
- `npx playwright test` on statistics, statistics-bb100, statistics-sit-and-go, statistics-lineup, back-focus, play-money, report-style: 24 passed.
- `npm run format`; `npm run lint`: clean; `npm run typecheck`: clean; `npm test` (coverage): exit 0, thresholds held (style-summary.ts 100% lines); `npx vitest run`: 445 files passed / 11 skipped, 1844 tests passed / 68 skipped.
- No locked test edited; no blocked.json.

## FIX r1
- [MAJOR] style-counts-trust-inconsistent-record: fixed. `handStyleCounts` (`src/stats/style-stats.ts`) now counts a showdown (and a won showdown) only when `sawFlop` is 1, so showdowns <= sawFlop and WTSD/W$SD stay within 0..100%. `parseHandRecord` not changed (orchestrator guidance). Regression case in `tests/stats/style-stats.test.ts`: `endedBy: 'showdown'` with a 0/1/2-card board gives sawFlop=0, showdowns=0, showdownsWon=0. With the fix reverted it fails (1 failed | 4 passed); with the fix restored, 5 passed.
- `npm test` (coverage): exit 0, 445 files passed / 11 skipped, 1845 tests passed / 68 skipped (Session Report locked tests included). `npm run format`, `npm run lint`, `npm run typecheck`: clean. No locked test edited, no blocked.json.
