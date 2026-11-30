# Build log

## BUILD (2026-11-30)
- Added the helper module + unit tests, the browser harness, `buildBotSpeedHarness()`, the opt-in Playwright spec, the `e2e:slow` entry and the README bullet. No `src/` changes.
- `npm run format`, `npm run typecheck`, `npm run lint`: clean.
- `npm test`: 426 files passed / 11 skipped; 1770 tests passed / 66 skipped.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/bot-speed.spec.ts --project=chromium`: 1 passed (10.3 s). p95: TAG 0.50 ms, Calling station 1.40 ms, Maniac 0.80 ms, Rock 0.50 ms (limit 100 ms). Apple M4 Pro, Playwright Chromium.
- `TLH_SLOW_TESTS=1 BOT_DECISION_LIMIT_MS=0.01 npx playwright test e2e/bot-speed.spec.ts --project=chromium`: 1 failed, exit 1, printed `TAG: p95 0.50 ms > 0.01 ms`, `Calling station: p95 1.40 ms > 0.01 ms`, `Maniac: p95 0.90 ms > 0.01 ms`, `Rock: p95 0.50 ms > 0.01 ms` (SPEC-03 / AC#2 end to end).
- `npx playwright test e2e/bot-speed.spec.ts` (no opt-in): 2 skipped (chromium, webkit).
