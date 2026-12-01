## Build (TASK-2.12)
- Added the `'ready'` advice request and `AdviceClient.ready()`, `loadStrategy()` with a 10 s timeout that disposes the client, `SplashScreen` (loading and failed states, Retry focus), the AppRoot launch gate with a load token, splash styles and `docs/ui/splash.md`.
- Tests: `tests/table/advice-ready.test.ts` (1), `tests/ui/strategy-load.test.ts` (2), `tests/ui/splash.acceptance.test.tsx` (3), `e2e/splash.spec.ts` (5 x 2 engines, with the A-4 init script; `--repeat-each=3` gave 30/30).
- `npm run format`, `npm run lint`: clean. `npm run typecheck`: 0 errors. `npm test`: exit 0, 383 files passed, 11 skipped, coverage thresholds held.
- `npm run e2e` (full, Chromium + WebKit): 471 passed, 21 skipped, 0 failed. No earlier test was edited.
