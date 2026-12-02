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

- Install: opens `tlh-precache-<version>` and adds every listed file. If any file cannot be fetched, install
  fails and the worker never activates; the next online visit tries again.
- Activate: deletes other `tlh-precache-*` caches (never caches with other names) and claims open pages, so the
  first page is controlled without a reload.
- Fetch: only same-origin GET requests are handled. A navigation gets the cached `index.html` (the app has no
  URL routes); any other request gets its own cached file. Both look up with `ignoreVary`, because the server
  sends `Vary: Origin` and the page's `crossorigin` script and style requests carry an `Origin` header the
  precache requests did not. A miss falls through to the network. Non-GET and cross-origin requests are not
  touched.
- No `skipWaiting()`, no reload, no messages and no logging. After a new build, the new worker waits until every
  tab of the old version is closed; the update experience is TASK-13.8.

## Registration

`registerServiceWorker(browserServiceWorkerHost())` registers `<BASE_URL>sw.js` with scope `BASE_URL` (`/`) only
in production builds (`import.meta.env.PROD`) and only where `navigator.serviceWorker` exists (secure contexts:
`localhost` or HTTPS). It waits for the window `load` event, so it never delays the first render. A failed
registration is ignored and the app keeps working online. `npm run dev` never registers a worker.

## Development

A preview build that was opened once keeps being served from the old cache until the new worker takes over. To
drop a stale worker in Chrome: DevTools → Application → Service workers → Unregister (and Storage → Clear site
data to empty the cache). To try offline: `npm run build && npm run preview`, open http://localhost:4173, wait
until `sw.js` shows as activated, then tick Network → Offline and reload.

## Tests

- `e2e/offline.spec.ts`: after one online visit, a new page in the same context with the network off opens Home
  (axe clean), and a 20-hand cash session with Hint, the Hand Review panel and Leave table ends in a saved
  Session Report, with every request answered by the service worker. A negative control shows the same offline
  relaunch fails without a service worker.
- Every other e2e spec runs with service workers blocked (`serviceWorkers: 'block'` in `playwright.config.ts`),
  so cached builds never mask a change and `page.route` still sees every request. Only `e2e/offline.spec.ts`
  opts in with `test.use({ serviceWorkers: 'allow' })`.
- Unit: `tests/pwa/precache.test.ts` (helpers), `tests/pwa/service-worker.test.ts` (the rendered worker in
  `node:vm`), `tests/pwa/register-service-worker.test.ts`.
