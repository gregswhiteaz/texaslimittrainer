## BUILD (2026-11-30)
- Wrote `tests/support/hint-speed.ts` + unit test, the hint-speed harness page, its builder/opener/recorder in `table-harness-bundle.ts`, `e2e/hint-speed.spec.ts`, the `e2e:slow` entry and the README bullet. No `src/` changes.
- `npx vitest run tests/support/hint-speed.test.ts`: 3 passed.
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 434 files passed, 11 skipped; 1793 tests passed, 66 skipped.
- `npx playwright test e2e/hint-speed.spec.ts` (no env): 4 skipped (chromium + webkit).
- `TLH_SLOW_TESTS=1 npx playwright test e2e/hint-speed.spec.ts --project=chromium --workers=1`: 2 passed (2.0 min). Printed `Hint card: p95 31.60 ms over 200 hints (limit 1000 ms)`; 2 players p95 31.60 ms over 68, 6 players 31.90 ms over 68, 10 players 31.40 ms over 64. Long-task test: 3 multiway river windows, no blocking task, liveness busy loop recorded (9.4 s).
- `TLH_SLOW_TESTS=1 HINT_CARD_LIMIT_MS=1 ... -g "95th percentile"`: 1 failed as intended, printed `Hint card: p95 31.57 ms > 1 ms`.
