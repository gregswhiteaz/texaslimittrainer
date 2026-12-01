# Changes: TASK-2.12

- `src/table/advice-service.ts` — `'ready'` request kind and `AdviceValue` (D-2); no new import.
- `src/ui/advice/advice-client.ts` — `ready()` method; `Payload` gains `{ kind: 'ready' }`.
- `src/ui/splash/strategy-load.ts` — new: `STRATEGY_LOAD_TIMEOUT_MS`, `loadStrategy()` (A-1).
- `src/ui/splash/SplashScreen.tsx` — new: splash loading and failed states, text constants (D-4), Retry focus (A-7).
- `src/ui/AppRoot.tsx` — launch gate `launch: 'loading' | 'failed' | 'ready'` with load token (D-3).
- `src/ui/styles.css` — `.splash-screen`, `.splash-logo`, `.splash-progress` (indeterminate, reduced-motion off), `.splash-retry` (A-6).
- `docs/ui/splash.md` — new: what the splash waits for, failure, Retry, timeout, test mechanism.
- `tests/table/advice-ready.test.ts` — new unit test (SPEC-07).
- `tests/ui/strategy-load.test.ts` — new unit tests (SPEC-08, SPEC-09).
- `tests/ui/splash.acceptance.test.tsx` — new render acceptance tests (SPEC-01, SPEC-03, SPEC-06).
- `e2e/splash.spec.ts` — new Playwright acceptance tests (SPEC-01 to SPEC-06) with the A-4 init script.

No new dependencies.
