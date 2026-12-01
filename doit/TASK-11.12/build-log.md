
## BUILD (2026-11-30) — blocked
- Wrote `src/stats/trend-summary.ts` and the `add` / `trendData` changes in `src/storage/hand-store.ts`; `npx tsc --noEmit` clean.
- Deviation found: no global `IDBKeyRange` in Vitest (node env, injected fake-indexeddb factory), so `trendData` reads `meta.getAll()` and per-key `hands.get` instead of the §5 key ranges.
- `npx vitest run tests/storage` -> 2 failed | 53 passed | 1 skipped. Failures: locked `tests/storage/session-records.acceptance.test.ts` (TASK-3.10) and unlocked `tests/storage/hand-store.test.ts:133` both pin the `add` transaction scope without `meta`. The spec (§10) says no existing test needs editing, so this is a spec contradiction: wrote `blocked.json` and stopped. No new tests, scale helpers, e2e timing test, docs or README written yet; no slow runs made.

## BUILD (2026-11-30) — continued after Q-2 / Q-3
- Q-2: re-pinned the `add` scope first: `tests/storage/session-records.acceptance.test.ts:128` (locked, TASK-3.10, unlocked) to `[HANDS_STORE, META_STORE, SESSIONS_STORE]` and `tests/storage/hand-store.test.ts:138` to `[HANDS_STORE, META_STORE]`. No assertion dropped. `npx vitest run tests/storage` -> 20 files passed, 1 skipped; 55 tests passed, 1 skipped. Deleted the stale `blocked.json`.
- Added `majorScaleMax` / `bb100Scale` to `src/stats/trends.ts` and used them in `StatisticsScreen.tsx`. With the old spread restored temporarily, `tests/ui/statistics-scale.acceptance.test.tsx` failed with `RangeError: Maximum call stack size exceeded`; with the fix it passes.
- New tests: trend-summary (SPEC-08), chart-scale (SPEC-09), statistics-scale (SPEC-10), statistics-speed helpers (SPEC-02/03), trend-summary store acceptance (SPEC-04/06/07), 100k opt-in (SPEC-05, added to `test:slow`), and the 100k e2e timing test (SPEC-01).
- `TLH_SLOW_TESTS=1 npx vitest run tests/storage/trend-summary-100k.acceptance.test.ts` -> 1 passed (38.5 s).
- `TLH_SLOW_TESTS=1 npx playwright test e2e/statistics-speed.spec.ts --project=chromium -g "100,000"` -> 1 passed (1.2 m): `Statistics first open (summaries built): 2686 ms`; `Statistics open: p95 233.80 ms over 200 opens (limit 2000 ms)`; median 227.20 ms, min 223.40 ms, max 246.90 ms (Apple M4 Pro, Playwright 1.65.1, Chromium 159.0.8154.6).
- Forced failure, `STATS_OPEN_LIMIT_MS=1`: 1 failed, received `["Statistics open: p95 234.20 ms > 1 ms"]` (first open 2651 ms).
- `npm run format` ok; `npm run lint` ok; `npm run typecheck` ok; `npm test` -> 452 files passed, 12 skipped; 1865 tests passed, 69 skipped; coverage thresholds held (all files 90.95% statements).
- `npx playwright test e2e/statistics-speed.spec.ts` -> 4 skipped (opt-in). `npx playwright test e2e/statistics e2e/home-control.spec.ts` -> 42 passed, 4 skipped. Full `npx playwright test` -> 633 passed, 33 skipped.
- Scope: 17 files (the spec's 15 plus the 2 re-pinned tests from Q-2), about +1,300 / -29 lines. That is over the 15-file / 1,000-line budget, and most of the extra lines are tests.

## FIX round 1

- Brief 1 / Orchestrator 3 `style-counts-not-consistent`: fixed. `isHandStyle` in `parseRow` rejects counts `handStyleCounts` can't return. Every count is not required to be 0 or 1: `postflopAggressive` and `postflopCalls` are per-action counts and `handStyleCounts` can return values above 1. They must be 0 when `handsDealt` is 0. Tests: the WTSD > 100% row in `tests/storage/trend-summary-integrity.test.ts`, plus unit cases in `tests/stats/trend-summary.test.ts`. Both fail with the check reverted.
- Orchestrator 1 `summary-request-error-aborts-hand-write`: fixed. `contained()` puts preventDefault and stopPropagation `onerror` handlers on the summary get and put. The test makes the meta put, and then the meta get, fail asynchronously (an `add` over an existing key gives a ConstraintError). It fails with the handlers reverted, and also with only the get handler reverted.
- Orchestrator 2 `chunk-not-checked-against-key`: fixed. `parsedChunk(value, key)` returns null unless the key equals `summaryKey(chunk.sessionId, chunk.chunk)`. The test fails with the check reverted.
- Commands: `npm run typecheck` clean, `npm run lint` clean, and the targeted vitest runs pass (3/3 new integrity tests).
- `npm test`: 453 files passed, 12 skipped; 1868 tests passed, 69 skipped. An earlier gate run collided with my own background run on the coverage directory lock. That was not a test failure.
- Opt-in checks: Chromium Statistics open with 100,000 hands, p95 234.10 ms over 200 opens (median 227.30 ms, first open 2638 ms), limit 2000 ms, passed. The `trend-summary-100k` vitest equality check passed (39.0 s).
