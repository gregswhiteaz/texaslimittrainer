# Changes: TASK-13.9

- `e2e/launch-speed.spec.ts`: new. The repeat-launch wiring test (every push) and the two opt-in 200-launch timing tests (empty store, 100,000 hands) on the production CSP build at 4174 (SPEC-01..04). Its `launchScaleLayout` makes the last of the 400 sessions a paused cash session (qa.md Q-1), and the 100,000-hand test checks the store is unchanged after the timed launches. Every timed launch must have its document served by sw.js: the navigation response is `fromServiceWorker()` and the init script records sw.js as controller at document start (J-1-01).
- `tests/support/launch-speed.ts`: new. `LAUNCH_LIMIT_MS`, `LAUNCH_SAMPLES`, `launchReport`, `slowLaunches` (SPEC-05).
- `tests/support/launch-speed.test.ts`: new. Unit tests for the report helpers (SPEC-05).
- `e2e/support/hand-records.ts`: modified. Exports the shared in-page 100,000-hand seeder `seedScaleHands` (A-6).
- `docs/ui/splash.md`: modified. "Launch time (TASK-13.9, REQ-055.4)" section with the recorded p95 results, and the new tests in its "Tests" list (SPEC-08).
- `package.json`: modified. Adds `e2e/launch-speed.spec.ts` to the `e2e:slow` file list (SPEC-04).
- `playwright.config.ts`: modified (comments only). Names `e2e/launch-speed.spec.ts` among the specs that allow service workers and use 4174.

No new dependencies.
