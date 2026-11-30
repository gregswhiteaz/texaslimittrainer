# TASK-11.12 changes (BUILD)

- `src/stats/trend-summary.ts` — new: trend summary chunk format, row build, validation (`parseTrendSummary`), merge (`withRows`).
- `src/storage/hand-store.ts` — modified: `add` writes the hand's summary row into its `meta` chunk in the same strict transaction; `trendData` reads summaries and hand keys, reads in full only hands without a valid summary, and saves the backfilled summaries (Q-3 deviation: `meta.getAll()` and per-key `hands.get`, no `IDBKeyRange`).
- `src/stats/trends.ts` — modified: loop-based `majorScaleMax` and `bb100Scale` chart scales (AC#4).
- `src/ui/stats/StatisticsScreen.tsx` — modified: uses `majorScaleMax` / `bb100Scale` instead of spreading points into `Math.max`/`Math.min`.
- `tests/storage/session-records.acceptance.test.ts` — modified (TASK-3.10 locked test, unlocked per Q-2): expected `add` scope re-pinned to `[HANDS_STORE, META_STORE, SESSIONS_STORE]`; no assertion dropped.
- `tests/storage/hand-store.test.ts` — modified (Q-2): expected `add` scope re-pinned to `[HANDS_STORE, META_STORE]`; no assertion dropped.
- `tests/stats/trend-summary.test.ts` — new: SPEC-08 unit tests.
- `tests/stats/chart-scale.test.ts` — new: SPEC-09 scale helpers at 150,000 points.
- `tests/ui/statistics-scale.acceptance.test.tsx` — new: SPEC-10, 150,000 day points render both charts.
- `tests/storage/trend-summary.acceptance.test.ts` — new: SPEC-04, SPEC-06, SPEC-07 store behaviour.
- `tests/storage/trend-summary-100k.acceptance.test.ts` — new: SPEC-05 opt-in 100,000-hand equality.
- `tests/support/statistics-speed.ts` — new: limit, env override, report and slow lines, A-2 seed layout, pools and session records.
- `tests/support/statistics-speed.test.ts` — new: SPEC-02, SPEC-03.
- `e2e/statistics-speed.spec.ts` — modified: the opt-in 100,000-hand, 200-open timing test (SPEC-01); the 3,000-hand test unchanged.
- `package.json` — modified: `test:slow` lists `tests/storage/trend-summary-100k.acceptance.test.ts`.
- `docs/stats/trends.md` — modified: "Stored trend summaries" and "Speed" sections, test list.
- `README.md` — modified: "Statistics open" timing-check bullet.
- `doit/TASK-11.12/blocked.json` — deleted: the block is resolved (Q-2, Q-3).

No new dependencies.

## FIX round 1

- `src/stats/trend-summary.ts` — modified: `parseRow` accepts a row's style counts only when `handStyleCounts` could return them (all zeros, or `handsDealt` 1 with `voluntary`/`sawFlop` 0 or 1, `preflopRaised <= voluntary`, `showdownsWon <= showdowns <= sawFlop`).
- `src/storage/hand-store.ts` — modified: a chunk is used only when its stored key equals `summaryKey(chunk.sessionId, chunk.chunk)` (`trendData` reads the META_STORE keys too; `putRows` checks the key it read). The summary `get` and `put` requests get `onerror` handlers that call `preventDefault()` and `stopPropagation()`, so a failure in either cannot abort the hand write.
- `tests/stats/trend-summary.test.ts` — modified: possible and impossible style counts (SPEC-08).
- `tests/storage/trend-summary-integrity.test.ts` — new: a WTSD > 100% chunk is rejected and rebuilt (SPEC-07); a chunk stored under another key is not used and its own key is rebuilt; a failed summary put or get keeps the hand and commits.
