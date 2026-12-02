# Launch splash (TASK-2.12, REQ-001, REQ-060.3, REQ-061.3)

On launch the app shows a splash with the TLH logo, the tagline and a loading bar until the rules engine and
strategy data (charts, ranges, bot styles) have loaded. Home then opens with no click or key press.

- `src/ui/splash/SplashScreen.tsx`: the splash in its loading and failed states, and its text constants.
- `src/ui/splash/strategy-load.ts`: `loadStrategy()` and `STRATEGY_LOAD_TIMEOUT_MS`.
- `src/ui/AppRoot.tsx`: the launch gate (`launch: 'loading' | 'failed' | 'ready'`): the migration or newer-data
  screen if launch found one, else ErrorScreen if an unexpected error is showing, else App once `ready`, else the
  splash.
- `src/table/advice-service.ts` / `src/ui/advice/advice-client.ts`: the `'ready'` request and
  `AdviceClient.ready()`.

## What the splash waits for

The advice worker bundle carries its own copy of the engine, bots, advice code, charts and ranges, which are
parsed when its modules are imported. It is the one part of the app that loads asynchronously; the main bundle
evaluates its copy before React renders. So the splash waits for the shared advice worker to answer a
`{ kind: 'ready' }` request: the worker can only answer once every module has loaded.

The splash does not wait for the settings, last-config, paused-session or report reads; App starts those when it
mounts after the splash. The splash shows once per page load: Return Home from the error screen does not show it
again.

## Failure and Retry

Loading fails on a worker `error` or `messageerror` event (for example a chart that fails to parse on import), or
when no answer arrives within `STRATEGY_LOAD_TIMEOUT_MS` (10 s); on a timeout the client is disposed. The failure
is logged as `Strategy data could not be loaded` and never shown in detail. The splash then shows the alert
`TLH Trainer could not load its rules engine and strategy charts.` and a `Retry` button, which takes focus.

Retry returns the splash to its loading state. `sharedAdviceClient()` sees the failed client and builds a new
worker, which is asked for `'ready'` again. Only the latest attempt sets the state.

A failed stored-data migration (TASK-13.7) is different: `launchReady` rejects with the `MigrationError` and
the splash is replaced by the migration error screen naming the failing step, with no Retry, and Home never
opens. See `docs/storage/migrations.md`, "When a migration fails".

A database newer than the running build (TASK-13.8 AC#7; for example an older cached build opened after an
update) makes the storage open fail with a `VersionError`. `launchReady` logs
`Stored data is newer than this version` and rejects with `NewerDataError` (`src/storage/migrations.ts`), whatever
the strategy load did. `AppRoot` then shows `src/ui/error/NewerDataScreen.tsx` in place of the whole app (after
the migration screen in priority): the heading `A newer version of TLH Trainer is needed` and the text
`Your data was saved by a newer version of TLH Trainer than this one.` and
`Nothing was changed. Close TLH Trainer and open it again, or reload the page, to get the latest version.` It has
no controls (a Reload button could loop while an old worker controls the only tab), App never mounts and nothing
is written. Other storage open failures (blocked, timed out) still open Home as before. Tests:
`tests/ui/newer-data.acceptance.test.tsx`, `e2e/newer-data.spec.ts`, and the offline case in
`e2e/update.spec.ts`.

## Launch time (TASK-13.9, REQ-055.4)

A repeat launch reaches an interactive Home within 3.0 s at the 95th percentile, with an empty store and with
100,000 stored hands (REQ-053.1). `e2e/launch-speed.spec.ts` checks it; nothing in `src/` is timed or marked.

- What is timed: a launch is opening `/` in a new page of a browser context whose service worker (`sw.js`) is
  already active and controlling, so the app comes from the cache with no network round trip. Browser process
  start is not timed. The time runs from navigation start (`performance.now()` = 0) to the first DOM mutation or
  animation frame where `nav[aria-label="Main menu"]` has a `data-paused` other than `loading`. By then the
  splash has gone and the paused-session read has settled. An init script records it, so the app has no hook.
  Every launch must be controlled by `sw.js` and make only same-origin requests, or the test fails.
- Build: the production build with the CSP (`dist-csp`, `http://localhost:4174`), with service workers allowed.
- Samples: 200 launches per case, all counted (the first visit before them installs the service worker and opens
  the database). p95 is nearest-rank (`tests/support/bot-speed.ts`); a p95 of exactly 3000 ms passes.
- 100,000-hand seed: TASK-11.12's 400 sessions × 250 hands, cloned from real played hands and written raw at v6
  after the first visit (`seedScaleHands` in `e2e/support/hand-records.ts`). All sessions but the last are ended.
  The last is a paused cash session (in TASK-11.12's layout it is a sit-and-go with a finishing position, which
  Home would end), so every launch settles with `data-paused="shown"`. No reports are seeded, and the test checks
  the store is unchanged after the 200 launches.
- How to run: `npm run e2e:slow`, or `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts`. Without
  the variable only the wiring test runs (two launches, no bound).

Results on 2026-12-02 (Apple silicon Mac, 200 launches each):

| Browser  | Empty store p95 | 100,000 hands p95 |
| -------- | --------------- | ----------------- |
| Chromium | 100.00 ms       | 105.40 ms         |
| WebKit   | 115.00 ms       | 119.00 ms         |

## Look and accessibility

Centred in the dark theme: the 440 px logo (`src/assets/tlh-logo.jpg`, the same file Home uses; no copy), the
tagline, and an indeterminate red bar (`role="progressbar"` with no value, labelled by the `role="status"`
loading text). The bar does not animate under `prefers-reduced-motion: reduce`. The splash has no `<h1>`, so
Home's `TLH Trainer` heading stays unique. `aria-busy` is true while loading.

## Tests

- `tests/table/advice-ready.test.ts`, `tests/ui/strategy-load.test.ts`: the `'ready'` answer, worker failure
  and the timeout (fake timers).
- `tests/ui/splash.acceptance.test.tsx`: the markup of both states, and the single logo file.
- `e2e/splash.spec.ts` (Chromium and WebKit): the loading splash (worker replies held by
  `delayWorkerReplies`), Home without input, and the failure states. The "unloadable strategy data" build is a
  Playwright init script: while `window.__tlhStrategyUnloadable` is true, every advice worker is built from a
  blob script that throws on load, and `window.__tlhAdviceWorkers` counts advice-worker constructions. Nothing in
  `src/` has a test hook, and the app makes no new requests.
- `e2e/launch-speed.spec.ts` (Chromium and WebKit): the repeat-launch wiring test on every push, and the opt-in
  200-launch timing tests (empty store, 100,000 hands). `tests/support/launch-speed.test.ts`: the report helpers.
