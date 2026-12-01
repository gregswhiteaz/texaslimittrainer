# Launch splash (TASK-2.12, REQ-001, REQ-060.3, REQ-061.3)

On launch the app shows a splash with the TLH logo, the tagline and a loading bar until the rules engine and
strategy data (charts, ranges, bot styles) have loaded. Home then opens with no click or key press.

- `src/ui/splash/SplashScreen.tsx`: the splash in its loading and failed states, and its text constants.
- `src/ui/splash/strategy-load.ts`: `loadStrategy()` and `STRATEGY_LOAD_TIMEOUT_MS`.
- `src/ui/AppRoot.tsx`: the launch gate (`launch: 'loading' | 'failed' | 'ready'`): ErrorScreen if an
  unexpected error is showing, else App once `ready`, else the splash.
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
