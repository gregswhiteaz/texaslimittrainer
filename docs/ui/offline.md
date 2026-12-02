# Offline after the first visit (TASK-13.4, REQ-065.1, REQ-058.1)

The production build ships a small hand-written service worker, `sw.js`. On the first online visit it
precaches every file of the build output and takes control of the page. From then on every app request is
answered from that cache, so with no network the app still launches (splash, then Home) and every screen works.

- `tools/pwa/precache-plugin.ts`: the Vite plugin `precachePlugin()` and its helpers (`listOutputFiles`,
  `precacheVersion`, `renderServiceWorker`, `readPrecacheList`, `precacheProblems`).
- `src/pwa/service-worker.js`: the service-worker template, with two markers the plugin fills in.
- `src/pwa/register-service-worker.ts`: registration, called from `src/main.tsx`.

## How the precache list is made

The plugin runs at the end of `vite build` (`closeBundle`, build only). It lists every file under the resolved
output directory on disk (honouring `--outDir`), except `sw.js` itself, sorted. It writes the list and a version
into the template and saves the result as `<outDir>/sw.js`:

- `PRECACHE_FILES`: the list, as paths relative to the output directory.
- `PRECACHE_VERSION`: the first 16 hex characters of a SHA-256 over every listed file's path and bytes. Any
  change to any output file changes `sw.js`, so the browser sees a new version.

Because the list comes from the build output, files added later (new screens, the manifest and icons of
TASK-13.12, anything under `public/`) are precached with no change here. `tests/pwa/precache.acceptance.test.ts`
builds into a temp folder on every push and fails naming any output file missing from the list (AC4).

A template without one of the markers fails the build with `service-worker template is missing marker …`.

## Cache rules

- Install: opens `tlh-precache-<version>` and adds every listed file, each as a `Request` with
  `cache: 'reload'`, so the fetch bypasses the browser's HTTP cache (TASK-13.8 AC#8). If any file cannot be
  fetched, install fails and the worker never activates; the next online visit tries again.
- Activate: deletes other `tlh-precache-*` caches (never caches with other names) and claims open pages, so the
  first page is controlled without a reload.
- Fetch: only same-origin GET requests are handled. A navigation gets the cached `index.html` (the app has no
  URL routes); any other request gets its own cached file. Both look up with `ignoreVary`, because the server
  sends `Vary: Origin` and the page's `crossorigin` script and style requests carry an `Origin` header the
  precache requests did not. A miss falls through to the network. Non-GET and cross-origin requests are not
  touched.
- No `skipWaiting()`, no reload, no messages and no logging. After a new build, the new worker waits until every
  tab of the old version is closed (see "Updates").

## Updates (TASK-13.8, REQ-065.2, REQ-065.3)

A new version never changes the app in the middle of a session:

- Detection is the browser's own: `register()` at every launch and every navigation check `sw.js` for changes.
  The app adds no polling, timer or message channel. A version deployed while the app runs is downloaded at the
  next check, so it may apply one launch later.
- The new worker installs in the background and then waits (`registration.waiting`). The running version keeps
  serving every request from its own cache, with no reload, until every tab of it is closed. The next launch
  runs the new version; its activate step deletes the old cache.
- `cache: 'reload'` on the install fetches matters when the host sends a long `max-age`: without it, the new
  cache could hold the old build's `index.html` from the HTTP cache next to the new build's assets.
- The version that last ran is kept in the `meta` store under `appVersion` as `{ version: string }`
  (`src/storage/app-version-record.ts`). After launch (so after every migration), `launchUpdateNotice()` in
  `src/pwa/update-notice.ts` runs once per page load: if a valid stored version differs from `APP_VERSION`, it
  writes the new one and Home shows `Updated to version <x>` (`<p class="home-update" role="status">`) until the
  user leaves Home. A fresh install (no record, or an invalid one) writes the record and shows nothing; the same
  version writes nothing. The versions are compared as strings. If the read or write fails, no notice shows and
  `App version could not be recorded` is logged. Reset data clears the record with everything else.
- `package.json`'s `version` is the version string, so a rebuild without a version bump shows no notice.
  The version is bumped by hand (decision TASK-13.16: started at 1.0.0): run
  `npm version <x.y.z> --no-git-tag-version`, then `npm run build`, and the next launch shows the notice.
- A database newer than the running build (an old cached build after an update) shows the newer-data screen;
  see `docs/ui/splash.md`.

### The e2e update server

`e2e/update.spec.ts` needs two builds at one origin. The third `webServer` in `playwright.config.ts` builds
`1.0.0` into `dist-update/n` and `1.0.1` into `dist-update/n1` (`TLH_E2E_APP_VERSION` overrides the version
string; e2e only, never shipped) and runs `tools/e2e/serve-updates.ts`. That is a test-only `node:http` server on
`localhost` ports 4175 (Chromium project) and 4176 (WebKit project). Each port serves `n` until
`POST /__e2e/deploy?build=n1` (or `n`) switches it, every file with `Cache-Control: public, max-age=31536000`.
Paths outside the build directory get 404. The deploy state is per port and shared by every test on it, so
run `e2e/update.spec.ts` with `--workers 1` whenever you use `--repeat-each`. To try it by hand:

```sh
TLH_E2E_APP_VERSION=1.0.0 npm run build -- --outDir dist-update/n --emptyOutDir
TLH_E2E_APP_VERSION=1.0.1 npm run build -- --outDir dist-update/n1 --emptyOutDir
node tools/e2e/serve-updates.ts --root dist-update --ports 4175,4176
# open http://localhost:4175, start a game, then:
curl -X POST 'http://localhost:4175/__e2e/deploy?build=n1'
```

DevTools → Application → Service workers then shows the new worker "waiting to activate" after a reload check.
Close the tab and open the origin again: Home says `Updated to version 1.0.1`.

## Registration

`registerServiceWorker(browserServiceWorkerHost())` registers `<BASE_URL>sw.js` with scope `BASE_URL` (`/`) only
in production builds (`import.meta.env.PROD`) and only where `navigator.serviceWorker` exists (secure contexts:
`localhost` or HTTPS). It waits for the window `load` event, so it never delays the first render. A failed
registration is ignored and the app keeps working online. `npm run dev` never registers a worker.

## Development

A preview build that was opened once keeps being served from the old cache until the new worker takes over. To
drop a stale worker in Chrome: DevTools → Application → Service workers → Unregister (and Storage → Clear site
data to empty the cache). To try offline: `npm run build && npm run preview`, open http://localhost:4180, wait
until `sw.js` shows as activated, then tick Network → Offline and reload.

## Tests

- `e2e/offline.spec.ts`: after one online visit, a new page in the same context with the network off opens Home
  (axe clean), and a 20-hand cash session with Hint, the Hand Review panel and Leave table ends in a saved
  Session Report, with every request answered by the service worker. A negative control shows the same offline
  relaunch fails without a service worker.
- `e2e/update.spec.ts` (update server): N+1 installs and waits while N plays 11 hands with no reload and only
  N's files; the next offline launch runs N+1, shows the notice once, and Settings says `Version 1.0.1`; a fresh
  install shows no notice; a newer database offline shows the newer-data screen.
- Every other e2e spec runs with service workers blocked (`serviceWorkers: 'block'` in `playwright.config.ts`),
  so cached builds never mask a change and `page.route` still sees every request. Only `e2e/offline.spec.ts`,
  `e2e/privacy.spec.ts` and `e2e/update.spec.ts` opt in with `test.use({ serviceWorkers: 'allow' })`.
- Unit: `tests/pwa/precache.test.ts` (helpers), `tests/pwa/service-worker.test.ts` (the rendered worker in
  `node:vm`), `tests/pwa/register-service-worker.test.ts`, `tests/pwa/update-notice.test.ts`,
  `tests/pwa/update-notice.acceptance.test.ts`, `tests/ui/home-update.acceptance.test.tsx`,
  `tests/e2e-tools/update-server.test.ts`.
