# Changes — TASK-11.9

- `src/stats/trends.ts` — `TrendData.finishes`, `SitAndGoRow`, `StatisticsView.sitAndGo` (rows per Major point, hide rule A-6), `SNG_*` texts, exported `groupLabel`; `filterTrendData` passes `finishes` through.
- `src/storage/hand-store.ts` — `trendData()` fills `finishes` from valid session records' `finishingPosition`.
- `src/ui/stats/StatisticsScreen.tsx` — third card "Sit-and-go results" with the Group / Average finish / Sit-and-gos table and note.
- `src/ui/styles.css` — `.stats-table` styling inside the stats card.
- `docs/stats/trends.md` — "Sit-and-go results (TASK-11.9)" section and the new tests in the Tests list.
- `tests/support/stat-records.ts` — `cloneSitAndGo` fixture (sit-and-go session record with optional `finishingPosition`).
- `tests/storage/trend-data.test.ts` — empty-store expectation includes `finishes: new Map()`; new SPEC-07 case.
- `tests/stats/sit-and-go-results.acceptance.test.tsx` — new, SPEC-01..05.
- `tests/storage/sit-and-go-results-3000.acceptance.test.ts` — new, SPEC-06 (normal suite).
- `e2e/statistics-sit-and-go.spec.ts` — new, SPEC-08.

No new dependencies.
