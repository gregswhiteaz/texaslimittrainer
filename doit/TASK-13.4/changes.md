# TASK-13.4 changes

- `tools/pwa/precache-plugin.ts` — new. Vite plugin `precachePlugin()` (`closeBundle`, build only) that writes `<outDir>/sw.js` from the template, plus the helpers `listOutputFiles`, `precacheVersion`, `renderServiceWorker`, `readPrecacheList`, `precacheProblems` (D-1, D-2).
- `src/pwa/service-worker.js` — new. Service-worker template: precache on install, delete older `tlh-precache-*` caches and `clients.claim()` on activate, cache-first fetch for same-origin GETs (navigations get `index.html`), no `skipWaiting` (A-2–A-4, D-3). Cache lookups use `ignoreVary: true`: `vite preview` answers with `Vary: Origin` and the page's `crossorigin` script/style requests carry an `Origin` header, so without it Chromium missed the cache offline.
- `src/pwa/register-service-worker.ts` — new. `registerServiceWorker(host)` and `browserServiceWorkerHost()` (A-5).
- `src/main.tsx` — calls `registerServiceWorker(browserServiceWorkerHost())` after render.
- `vite.config.ts` — adds `precachePlugin()` to `plugins`.
- `playwright.config.ts` — `serviceWorkers: 'block'` in the top-level `use` (A-6, D-4).
- `eslint.config.js` — `globals.serviceworker` for `src/pwa/service-worker.js`.
- `tests/support/sandbox.ts` — adds `tools/pwa/precache-plugin.ts` to `CONFIG_FILES`: the sandbox copies `vite.config.ts`, which now imports the plugin, so sandboxed `npm run test`/`test:unit` would otherwise fail to load the config. Not in the spec's file list; necessary for the existing toolchain tests.
- `e2e/support/offline.ts` — new. `waitForServiceWorkerControl`, `relaunchOffline`, `recordNetwork`.
- `e2e/offline.spec.ts` — new. Acceptance SPEC-01–SPEC-04 (Chromium and WebKit).
- `tests/pwa/precache.acceptance.test.ts` — new. Acceptance SPEC-05 (AC4).
- `tests/pwa/precache.test.ts` — new. Unit SPEC-06.
- `tests/pwa/service-worker.test.ts` — new. Unit SPEC-07 (worker in `node:vm`).
- `tests/pwa/register-service-worker.test.ts` — new. Unit SPEC-08.
- `docs/ui/offline.md` — new. Story documentation (SPEC-11).

No new dependencies.
