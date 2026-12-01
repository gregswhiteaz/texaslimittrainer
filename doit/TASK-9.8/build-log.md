# TASK-9.8 build log

## BUILD
- Added `tests/support/review-speed.ts` + unit test, `e2e/support/review-speed-harness.tsx`, additive exports in
  `e2e/support/table-harness-bundle.ts`, `e2e/review-speed.spec.ts` (opt-in, Chromium only), `e2e:slow` entry, README bullet.
- `npx vitest run tests/support/review-speed.test.ts`: 3 passed.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/review-speed.spec.ts --project=chromium`: 2 passed (1.0 m).
  `Review panel: p95 29.97 ms over 200 hands (limit 1000 ms)`; 2 players p95 29.73 ms (67), 6 players 30.17 ms (67),
  10 players 29.30 ms (66); `decisions per hand: 1×68 2×35 3×26 4×51 5×16 6×3 7×1 8×0`.
  `Grade queue: longest bot wait 6.8 ms over 370 bot requests (44 waited behind a grade; limit 400 ms)`.
- `REVIEW_PANEL_LIMIT_MS=1`, both tests: 2 failed, exit 1 (10-seat test lists 30 `review panel … > 1 ms after hand i` lines).
  With `-g "95th percentile"`: prints `Review panel: p95 29.83 ms > 1 ms`, 1 failed, exit 1.
- `npx playwright test e2e/review-speed.spec.ts` (no env): 4 skipped.
- `npm run format`, `npm run lint`, `npm run typecheck`: clean. `npm test`: 442 files passed / 11 skipped; 1830 tests passed / 68 skipped.
- `git diff --name-only main... -- src`: 0 files.
