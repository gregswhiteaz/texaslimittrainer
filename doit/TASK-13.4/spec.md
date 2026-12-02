# Spec: TASK-13.4 — Use every screen offline after the first visit

Status: READY (approved 2026-12-01)
Task: TASK-13.4 · Parent/epic: TASK-13 · Requirements: REQ-065.1, REQ-063.4, REQ-058.1 · Dream: limit-holdem-trainer

## 1. Summary
The production build gets a small hand-written service worker. At build time an in-repo Vite plugin lists every file in the build output and writes that list into `sw.js`. On the first online visit the worker precaches every listed file and takes control of the page. After that, every app request is answered from the cache, so with the network off the app still launches (splash, then Home) and the whole cash-game flow works: Game Config, Table, Hint, Hand Review, Leave table and the Session Report. Screens added later are covered automatically because the list comes from the build output. A check in every push proves the list matches the output (AC4).

## 2. Scope
- In scope:
  - A Vite build plugin (`tools/pwa/precache-plugin.ts`). It lists the output files, injects the list and a content hash into the service-worker template and writes `<outDir>/sw.js`.
  - The service-worker template `src/pwa/service-worker.js`: precache on install, take control on activate, serve from the cache on fetch.
  - Registration from `src/main.tsx` through `src/pwa/register-service-worker.ts`, in production builds only.
  - Isolating the e2e suite (service workers blocked by default; the offline spec opts in).
  - The offline e2e spec (AC1–AC3), the precache-completeness check (AC4), unit tests and docs.
- Not doing:
  - Web app manifest, icons, apple-touch-icon and the install flow (TASK-13.12). When those files land in the build output, the precache list picks them up with no change here.
  - Update UX: background update detection beyond the browser's default `sw.js` byte check, "Updated to version x", the stored last-run version and VersionError handling (TASK-13.8). This task never calls `skipWaiting()` and never forces a reload, so TASK-13.8 can build on it unchanged.
  - CSP and the third-party request scan (TASK-13.5).
  - Repeat-launch speed targets (TASK-13.9).
  - GitHub Pages or any deploy (decision-10; TASK-1.18 won't-do).
  - Runtime caching of anything that is not in the build output. The app fetches nothing else: `grep -rnE "fetch\(" src` finds no runtime fetch, and the only `url(` is an inline `data:` SVG at `src/ui/styles.css:500`.
  - Changes to any locked test, to `index.html` or to the engine, bots, advice, stats or table layers.
- Scope budget: files=14, lines=950

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Relaunch" in AC1/AC2 means: close the page and open a new page in the same Playwright browser context, which keeps the service-worker registration and Cache Storage, then `goto('/')` with the context offline (`context.setOffline(true)`). | yes | A Playwright context is the closest stand-in for a browser profile. A probe (Chromium and WebKit, Playwright 1.65.1) confirmed that an offline new page is served from the SW cache with `response.fromServiceWorker() === true`, and that the same offline navigation fails without a service worker. | Reload the same page (weaker: the old page's state could leak). |
| A-2 | The worker calls `clients.claim()` on activate, so the first online page is controlled without a reload, and it never calls `skipWaiting()`. | yes | Gives the deterministic "SW controls the page" wait that the e2e needs. On first install there is no older worker, so claiming is harmless. Leaving out `skipWaiting` keeps REQ-065.2 (new version only at the next launch) for TASK-13.8. | No claim (first page uncontrolled until reload); `skipWaiting` (breaks REQ-065.2). |
| A-3 | Cache-first with a versioned cache `tlh-precache-<hash>`, where `<hash>` is the first 16 hex chars of the SHA-256 over every listed file's path and bytes. Activate deletes other `tlh-precache-*` caches only. | yes | A versioned cache-first scheme is what REQ-065.2's "apply at next launch" needs. The hash makes the bytes of `sw.js` change whenever any output file changes, so the browser detects new builds. | Network-first (breaks offline speed); unversioned cache (stale mixes). |
| A-4 | Every same-origin **navigation** inside the scope is answered with the cached `index.html`. Same-origin GETs that are not in the cache fall through to `fetch`. Non-GET and cross-origin requests are not intercepted. | yes | The app has no URL routes (screens are React state, `src/ui/App.tsx`), so `index.html` is the right document for any navigation. Passing through unknown requests never makes the app worse than having no worker. | Offline fallback page; intercept everything. |
| A-5 | The worker is registered only when `import.meta.env.PROD` is true and `navigator.serviceWorker` exists, after the window `load` event, at `${import.meta.env.BASE_URL}sw.js` with scope `BASE_URL` (`/`). A registration failure is swallowed: nothing is logged or reported, and the app keeps working online. | yes | `npm run dev` must not cache dev modules. Insecure contexts (e.g. LAN IP over http) have no `navigator.serviceWorker`. Registering after `load` keeps it off the first-render path (same pattern as `src/main.tsx:24`). Silent failure matches REQ-058 (no telemetry). | Register in dev too; console warning. |
| A-6 | The e2e suite blocks service workers by default (`use.serviceWorkers: 'block'` in `playwright.config.ts`). Only `e2e/offline.spec.ts` opts in with `test.use({ serviceWorkers: 'allow' })`. | yes | Every spec runs against the same `vite preview` build. A worker would serve cached files and could change the existing `page.route` (`e2e/migration-failure.spec.ts`, `e2e/schema-migration.spec.ts`, `e2e/support/table-harness-bundle.ts`), fake-clock, worker-stub and IndexedDB specs, and their same-origin request logs (`e2e/home.spec.ts:239-258`). Each Playwright test already gets a fresh context, so nothing persists between tests. | Allow everywhere (stale builds and intercepted routes). |
| A-7 | The offline 20-hand session runs in the normal e2e suite (every push, Chromium and WebKit), not the slow group. | yes | Measured comparable: `e2e/home-control.spec.ts` plays 10 hands on the paused clock in 1.2 s, and `e2e/report-hints.spec.ts` takes 0.7 s (Chromium). 20 hands with hints and reviews is expected to take well under 30 s. The builder records the measured time in the notes. If it is over 30 s it stays in the normal suite anyway, because it is the wiring check for AC2/AC3. | Opt-in slow group. |
| A-8 | Playing 20 hands uses the pinned replay words `[0x9e3779b9, 1, 2, 3]` (`stubReplayWords`) and seating `[0, 0]` (`stubSeatingWords`). Hand 1 is played by check/call to the result, which reaches flop/turn decisions as in `e2e/review.spec.ts:174-190`, so equity numbers appear. Hands 2–20 are played by folding (`playToResult(..., { play: 'fold' })`). | yes | Deterministic and reuses existing helpers. Check/call in hand 1 guarantees a hint and a review with `Equity n` numbers. Folding afterwards cannot bust the user. | Check/call every hand (risk of a bust or rebuy dialog). |

## 3. Current system
- Vite 8 + React 19 + TypeScript 6 strict; Vitest 5 (`vite.config.ts:10-27`) and Playwright 1.65.1 with Chromium and WebKit (`playwright.config.ts:13-16`). The e2e web server runs `npm run build && npm run preview -- --port 4173 --strictPort` (`playwright.config.ts:17-22`), so every spec hits the production build at `http://localhost:4173/`, base `/`.
- The build output today is `dist/index.html` plus `dist/assets/{index-*.js, index-*.css, advice.worker-*.js, tlh-logo-*.jpg}`. The worker is created at `src/ui/advice/advice-client.ts:145` (`new Worker(new URL('./advice.worker.ts', import.meta.url), { type: 'module' })`). There is no `public/` folder, no manifest and no icons yet (TASK-13.12). Strategy data, ranges and banter are imported JSON bundled into the JS (no runtime fetch). `npm run build` takes about 0.3 s.
- Entry: `src/main.tsx:1-25`. It starts the advice worker, renders `AppRoot`, then calls `requestPersistenceOnce` (not awaited).
- `index.html:1-12` has no manifest link. This task does not change it.
- Lint: `npm run lint` = sync-copies check + `eslint . --max-warnings 0` + `prettier --check .` (`package.json` scripts). `eslint.config.js` uses `js.configs.recommended`, so `no-undef` applies to `.js` files. The template needs `globals.serviceworker` (the `globals` package is already a devDependency).
- `tsconfig.json` has `allowJs`/`checkJs` with `lib: ["ES2023","DOM","DOM.Iterable"]` over `src`, `tests`, `e2e` and `tools`. The SW template is type-checked with the DOM lib, so `ExtendableEvent`/`FetchEvent`/`ServiceWorkerGlobalScope` are not available. Use local JSDoc typedefs and cast `self`. Do not use `// @ts-nocheck` or a `/// <reference lib="webworker" />`, because that conflicts with DOM program-wide.
- CI gating: tests under `tests/toolchain/`, `tests/ci/` and `tests/git/` run only when tooling files change (`tools/ci/tooling-changed.js:15-39`, `.github/workflows/ci.yml:182-201`). `*.acceptance.test.*` files run in `test:sweeps` on every push (`package.json`). So the AC4 check goes in `tests/pwa/precache.acceptance.test.ts`, not `tests/toolchain/`.
- Existing code to reuse:
  - `tests/toolchain/build.test.ts:9-35` → the pattern for building into a temp `--outDir` with `spawnSync('npm', ['run','build','--','--outDir',outDir,'--emptyOutDir'])`, plus `REPO_ROOT`/`TOOLCHAIN_TIMEOUT_MS` from `tests/support/sandbox.ts:16,33`.
  - `e2e/support/paused-clock.ts:70-80,94-155,230` → `installPausedClock`, `runUntil`, `runUntilMyTurn`, `axeWithPausedClock`.
  - `e2e/support/hand-records.ts:257-266,309-341` → `storedReports`, `storedSessions`, `storedRecords`, `playToResult`, `advanceToHand`, `header`, `handOver`.
  - `e2e/support/table-locators.ts:4-62` → `enabledActions`, `checkOrCall`, `tableSection`.
  - `e2e/support/table-harness-bundle.ts:102,135` → `stubReplayWords`, `stubSeatingWords`.
  - `e2e/review.spec.ts:94-100` → the check/call-to-result loop pattern. `e2e/hint.spec.ts:44-53` → the ready-hint pattern (`button.hint-toggle`, `#hint-card [data-part="hint-action"]`).
  - `e2e/report-hints.spec.ts:28-75` → the New game → Start game → Leave table → stored report flow.
  - `src/ui/table/HintCard.tsx:28-39` (`hint-action`, `hint-equity`, `hint-required`, `hint-explanation`) and `src/ui/table/ReviewPanel.tsx:105` (`data-part="equity"`) → selectors for "numbers".

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Hand-written service worker plus an in-repo Vite plugin that generates the precache list from the build output. No new dependency (Q-1). | `vite-plugin-pwa` (+ workbox-build, about 100 transitive packages); `workbox-cli` post-build | About 120 lines of plugin and 90 lines of worker. Full control over REQ-065.2 semantics (no `skipWaiting`) for TASK-13.8. Nothing new to audit under REQ-058. Works with the `--outDir` CLI flag used by `tests/toolchain/build.test.ts`. | yes | Approved by user (Q-1; auto-accepted 2026-12-01) |
| D-2 | The plugin runs in `closeBundle` (`apply: 'build'`, `enforce: 'post'`). It reads the resolved `build.outDir` from `configResolved`, lists every file on disk recursively except `sw.js`, and writes `sw.js`. | `generateBundle` (misses files copied from `public/` and may miss worker sub-builds) | The listing from disk is by definition what gets served, including future `public/` files (manifest and icons). | no | n/a |
| D-3 | Cache-first, versioned cache, `clients.claim()`, no `skipWaiting()` (A-2, A-3). | Network-first; skipWaiting | Matches REQ-065.2 and leaves the update UX to TASK-13.8. | no | n/a |
| D-4 | Service workers are blocked in e2e by default; the offline spec opts in (A-6). | Allow globally | Keeps the existing suite isolated; config files are not locked. | no | n/a |

## 5. Design

### Files to create / modify
- `tools/pwa/precache-plugin.ts` — new. The Vite plugin `precachePlugin()` and the pure helpers `listOutputFiles`, `precacheVersion`, `renderServiceWorker`, `readPrecacheList` and `precacheProblems`.
- `src/pwa/service-worker.js` — new. Service-worker template (plain JS with JSDoc types) with injection markers.
- `src/pwa/register-service-worker.ts` — new. `registerServiceWorker(host)` and `browserServiceWorkerHost()`.
- `src/main.tsx` — modify (about 2 lines). Call `registerServiceWorker(browserServiceWorkerHost())` after render.
- `vite.config.ts` — modify. Add `precachePlugin()` to `plugins`.
- `playwright.config.ts` — modify. Add `serviceWorkers: 'block'` to the top-level `use`.
- `eslint.config.js` — modify. Add a block `{ files: ['src/pwa/service-worker.js'], languageOptions: { globals: globals.serviceworker } }`.
- `e2e/support/offline.ts` — new. `waitForServiceWorkerControl(page)`, `relaunchOffline(context, setup)` and `recordNetwork(page)`.
- `e2e/offline.spec.ts` — new (acceptance, AC1–AC3, negative control).
- `tests/pwa/precache.acceptance.test.ts` — new (acceptance, AC4).
- `tests/pwa/precache.test.ts` — new (unit, helpers).
- `tests/pwa/service-worker.test.ts` — new (unit, worker behaviour in `node:vm`).
- `tests/pwa/register-service-worker.test.ts` — new (unit).
- `docs/ui/offline.md` — new. How offline works, how the list is generated, how to clear a stale worker during development (DevTools → Application → Service workers → Unregister), and the e2e isolation rule.

### Components, interfaces and data
- `tools/pwa/precache-plugin.ts`
  - `listOutputFiles(outDir: string): string[]`: every regular file under `outDir`, recursively, as POSIX paths relative to `outDir`, sorted by code unit, excluding `sw.js` at the root. Example for today's build: `['assets/advice.worker-<h>.js','assets/index-<h>.css','assets/index-<h>.js','assets/tlh-logo-<h>.jpg','index.html']`.
  - `precacheVersion(outDir: string, files: readonly string[]): string`: the first 16 lowercase hex chars of SHA-256 over, for each file in order, `path + '\0' + bytes + '\0'`. It is deterministic: the same output gives the same value, and changing one byte in any file changes it.
  - `renderServiceWorker(template: string, files: readonly string[], version: string): string`: replaces the exact marker `/* @precache-files */ []` with `JSON.stringify(files)` and `/* @precache-version */ ''` with `JSON.stringify(version)`. It throws `Error('service-worker template is missing marker <marker>')` if a marker is not found exactly once.
  - `readPrecacheList(swSource: string): string[]`: the inverse. It parses the files array from a rendered `sw.js`, in the form `const PRECACHE_FILES = [...];`, and throws if it is absent.
  - `precacheProblems(list: readonly string[], files: readonly string[]): string[]`: one message per problem, sorted. `missing from precache list: <path>` for each output file not in the list. `not in build output: <path>` for each list entry that is not a file. Returns `[]` when they match.
  - `precachePlugin(): Plugin`: `name: 'tlh-precache'`, `apply: 'build'`, `enforce: 'post'`. `configResolved` stores `resolve(config.root, config.build.outDir)`. `closeBundle(error?)` does nothing if there is an error. Otherwise it reads `src/pwa/service-worker.js` (resolved from `config.root`), computes the list and version, and writes `<outDir>/sw.js`.
- `src/pwa/service-worker.js` (rendered to `sw.js`):
  - Top: `const PRECACHE_FILES = /* @precache-files */ [];` and `const PRECACHE_VERSION = /* @precache-version */ '';`. `const CACHE = 'tlh-precache-' + PRECACHE_VERSION;`. URLs are `new URL(file, self.registration.scope).href`.
  - `install`: `event.waitUntil(caches.open(CACHE).then((c) => c.addAll(urls)))`. If any fetch fails, install rejects and the worker never activates.
  - `activate`: `event.waitUntil(...)`. Delete every cache whose name starts with `tlh-precache-` and is not `CACHE`, then `self.clients.claim()`.
  - `fetch`: as in A-4. For a GET whose URL origin equals `self.location.origin`: if `request.mode === 'navigate'`, respond with the cached `new URL('index.html', scope)`, falling back to `fetch(request)` on a miss. Otherwise respond with `(await caches.open(CACHE)).match(request)`, falling back to `fetch(request)`. For any other request, do not call `respondWith`.
  - No `skipWaiting`, no `console` output, no `postMessage`.
- `src/pwa/register-service-worker.ts`
  - `export interface ServiceWorkerHost { readonly production: boolean; readonly baseUrl: string; readonly container: { register(url: string, options: { scope: string }): Promise<unknown> } | undefined; onLoad(listener: () => void): void; }`
  - `export function registerServiceWorker(host: ServiceWorkerHost): void`: if `!host.production` or `host.container === undefined`, return. Otherwise `host.onLoad(() => { void host.container.register(`${host.baseUrl}sw.js`, { scope: host.baseUrl }).catch(() => undefined); })`. It never throws and never leaves a rejected promise unhandled.
  - `export function browserServiceWorkerHost(): ServiceWorkerHost`: `production: import.meta.env.PROD`, `baseUrl: import.meta.env.BASE_URL`, `container: 'serviceWorker' in navigator ? navigator.serviceWorker : undefined`, `onLoad`: `document.readyState === 'complete'` ? run now : `window.addEventListener('load', l, { once: true })`.

### Rules and algorithms
- Worked example: an output of `index.html`, `assets/a-1.js` and `assets/b-2.css` gives `PRECACHE_FILES = ["assets/a-1.js","assets/b-2.css","index.html"]`. At scope `http://localhost:4173/` the worker caches `http://localhost:4173/assets/a-1.js`, `http://localhost:4173/assets/b-2.css` and `http://localhost:4173/index.html`. An offline navigation to `http://localhost:4173/` (or `/?x=1`) returns the cached `index.html`.
- Timers: no new Table timers. The only waits are event-based (`serviceWorker.ready`, `controllerchange`).

### Error handling and configuration
- Build: a missing template marker throws during `vite build` (non-zero exit) with the message above.
- Runtime: install failure → no activation, the app keeps working online, and install is retried on the next visit. A registration rejection is swallowed (A-5). A cache miss falls through to the network, which offline gives the browser's normal network error for that one request. This cannot happen for listed files.
- No new configuration or environment variables.

## 6. Behaviour specification

### SPEC-01: Offline relaunch opens the splash, then Home
- Verifies: AC#1, DoD#1, DoD#7, DoD#12
- Behaviour: Given a fresh context with service workers allowed, the app loaded once online at `/`, Home heading (level 1, `TLH Trainer`) visible, and `waitForServiceWorkerControl` resolved with `navigator.serviceWorker.controller.scriptURL === 'http://localhost:4173/sw.js'` and the registration's `active.state === 'activated'`. When the page is closed, `context.setOffline(true)` is set, and a new page with the paused clock installed goes to `/`. Then the level-1 heading `TLH Trainer` is visible, `navigator.onLine` is `false`, the text `TLH Trainer could not load its rules engine and strategy charts.` is not present, and axe reports no serious or critical violations (`axeWithPausedClock`). Runs in Chromium and WebKit.
- Verification: acceptance `e2e/offline.spec.ts::after one online visit the app relaunches offline to the splash and Home`

### SPEC-02: A full cash session works offline
- Verifies: AC#2, DoD#1, DoD#7, DoD#12
- Behaviour: Given the offline relaunch from SPEC-01 (A-8 stubs installed by `addInitScript` on the relaunched page), When the user selects `New game` and Game Config shows (heading `New game`), selects `Start game`, and plays 20 hands, Then the header reads `Cash · 6 players · $4/$8 · Hand #1` at the start. In hand 1 (check/call to the result) the hint card shows `[data-part="hint-action"]` matching `/^Recommended: \S/` and, at a postflop decision, `[data-part="hint-equity"]` matching `/^Equity \d/`. The auto-opened panel `Hand #1 review` (role `complementary`) shows at least one `[data-part="grade"]` and at least one `[data-part="equity"]` matching `/^Equity \d/`. In hands 2–20 the hint card shows `Recommended: \S` at the user's first decision of every hand in which the user acts, and the `Hand #n review` panel appears for each such hand. When the user then selects `Leave table`, Then the level-1 heading `Session report` is visible, and after `page.clock.runFor(5000)` exactly one stored report exists, the stored session has `handsPlayed === 20`, 20 hand records are stored with hand numbers 1–20, and the report has `hints.hinted ≥ 1` and `hints.hinted ≤ hints.decisions`. Runs in Chromium and WebKit.
- Verification: acceptance `e2e/offline.spec.ts::offline, a 20-hand cash session with hints and reviews ends in a saved Session Report`

### SPEC-03: The offline session's network log is all service-worker cache hits
- Verifies: AC#3, DoD#1, DoD#8
- Behaviour: Given `recordNetwork(page)` attached to the relaunched page before `goto` in the SPEC-02 test (`request`, `response` and `requestfailed` listeners), When the 20-hand session and Leave table finish, Then the failed-request list is `[]`, at least one request was recorded, every request URL has origin `http://localhost:4173`, every request has a response, and every response has `fromServiceWorker() === true`. Asserted in the same test as SPEC-02, both browsers.
- Verification: acceptance `e2e/offline.spec.ts::offline, a 20-hand cash session with hints and reviews ends in a saved Session Report`

### SPEC-04: Negative control — offline without a service worker fails
- Verifies: AC#1, AC#3
- Behaviour: Given a context with service workers blocked (the config default), the app loaded once online, When the page is closed, the context goes offline and a new page goes to `/`, Then `page.goto` rejects or the Home heading is not visible within 5 s. This proves the offline emulation is real, so SPEC-01–03 can fail. Both browsers.
- Verification: acceptance `e2e/offline.spec.ts::without the service worker the offline relaunch fails`

### SPEC-05: The precache list equals the build output
- Verifies: AC#4, DoD#1
- Behaviour: Given `npm run build -- --outDir <tmp> --emptyOutDir` exits 0, When `readPrecacheList(<tmp>/sw.js)` is compared with `listOutputFiles(<tmp>)` by `precacheProblems`, Then the result is `[]`. The list contains `index.html`, exactly one `assets/advice.worker-*.js`, at least one other `assets/*.js`, at least one `assets/*.css` and the `assets/tlh-logo-*.jpg`, and it does not contain `sw.js`. And when the list is taken without `index.html`, `precacheProblems` returns exactly `['missing from precache list: index.html']`, so the check fails naming the missing file.
- Verification: acceptance `tests/pwa/precache.acceptance.test.ts::the precache list in the built sw.js names every file in the build output`

### SPEC-06: Precache helpers
- Verifies: AC#4
- Behaviour: Given a temp dir with `index.html`, `assets/a-1.js`, `assets/b-2.css`, `nested/deep/c.json` and `sw.js`, Then `listOutputFiles` returns `['assets/a-1.js','assets/b-2.css','index.html','nested/deep/c.json']`. `precacheVersion` is 16 lowercase hex chars, stable across two calls, and different after one byte of `assets/a-1.js` changes. `readPrecacheList(renderServiceWorker(template, files, v))` returns `files`, and the rendered source contains `'tlh-precache-'` and `JSON.stringify(v)`. `renderServiceWorker` throws `service-worker template is missing marker /* @precache-files */ []` for a template without that marker. `precacheProblems(['a','x'], ['a','b'])` returns `['missing from precache list: b','not in build output: x']`.
- Verification: unit `tests/pwa/precache.test.ts`

### SPEC-07: Service-worker install, activate and fetch rules
- Verifies: AC#1, AC#3
- Behaviour: Given the template rendered with files `['assets/a-1.js','index.html']` and version `v1`, evaluated in `node:vm` with a fake `self` (scope `http://localhost:4173/`, origin `http://localhost:4173`), a fake `caches` and a spy `fetch`. Then: `install` opens `tlh-precache-v1` and calls `addAll` with `['http://localhost:4173/assets/a-1.js','http://localhost:4173/index.html']`, and if `addAll` rejects, the promise passed to `waitUntil` rejects. `activate` deletes `tlh-precache-old`, keeps `other-cache` and calls `clients.claim()` once. `skipWaiting` is never called. A navigate GET to `/anything?x=1` responds with the cached `index.html` without calling `fetch`. A cached asset GET responds from the cache without `fetch`. An uncached same-origin GET responds via `fetch(request)`. A POST and a cross-origin GET do not call `respondWith`.
- Verification: unit `tests/pwa/service-worker.test.ts`

### SPEC-08: Registration only in production, failure-safe
- Verifies: AC#1, DoD#4
- Behaviour: Given a fake host, When `registerServiceWorker` runs: with `production: false`, `register` and `onLoad` are never called. With `container: undefined`, it returns without throwing. With `production: true, baseUrl: '/'`, nothing is registered before load, and after the load listener runs `register('/sw.js', { scope: '/' })` is called once. When `register` rejects, there is no unhandled rejection (the test awaits a microtask flush with an `unhandledRejection` spy). `browserServiceWorkerHost().onLoad` runs the listener immediately when `document.readyState === 'complete'` (happy-dom).
- Verification: unit `tests/pwa/register-service-worker.test.ts`

### SPEC-09: Locked tests and the existing e2e suite still pass
- Verifies: DoD#2, DoD#8, DoD#10
- Behaviour: With service workers blocked by default, these locked tests pass unchanged: the build writes `index.html` and its bundle to a custom `--outDir` (the plugin honours it); the payment scan of every `dist/**/*.{js,html,css}` including `dist/sw.js` finds nothing; the `__tlhFault` scan of `dist` is empty; `dist/assets` still has exactly one `.jpg`; and the same-origin request logs in the e2e specs are unchanged. The full e2e suite is green in both browsers, and CI is green on `doit/TASK-13.4`.
- Verification: command `npx vitest run tests/toolchain/build.test.ts tests/ui/screen-list.acceptance.test.ts && npx playwright test e2e/play-money.spec.ts e2e/error-recovery.spec.ts e2e/splash.spec.ts e2e/smoke.spec.ts e2e/home.spec.ts && npm run e2e`

### SPEC-10: Project checks and untouched layers
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass. Coverage thresholds hold (the new `src/pwa/register-service-worker.ts` is unit-covered; `src/pwa/service-worker.js` is outside the `src/**/*.{ts,tsx}` coverage include). Golden spots pass. No file under `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/playtest` or `src/table` changes, so DoD#5 and DoD#6 hold by construction (no engine change, so no playtest is needed). There is no strategy content (DoD#9 N/A).
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/table`

### SPEC-11: Story documentation
- Verifies: DoD#11
- Behaviour: `docs/ui/offline.md` describes the precache plugin, the cache-first rules, the versioned cache, the e2e isolation rule (A-6) and how to unregister a stale worker in development. The story doc is published to Backlog.md.
- Verification: manual `grep -n "sw.js" docs/ui/offline.md`; `backlog doc list --plain` shows the TASK-13.4 doc.

## 7. Edge cases
- Install interrupted or one file unreachable → `addAll` rejects and the worker does not activate (SPEC-07). The next online visit retries.
- Registration unavailable (insecure context, dev server) or rejected → no-op, app works online (SPEC-08).
- Navigation to a deep or query URL offline → `index.html` (SPEC-07).
- Uncached same-origin request → passes through to the network (SPEC-07). Cannot happen for app files (SPEC-05).
- Non-GET or cross-origin requests → not intercepted (SPEC-07). The app makes none (TASK-13.5 scope).
- Stale build after a rebuild while a tab is open → the new worker waits. This is REQ-065.2 behaviour, owned by TASK-13.8 and documented in `docs/ui/offline.md`.
- Two tabs open → both are controlled after claim. Nothing is written by the worker, so there is no concurrency risk.
- IndexedDB, Web Worker and fake clock under SW control → exercised by SPEC-02. The worker does not touch IndexedDB or timers.
- Empty build output → N/A (Vite always emits `index.html`).

## 8. Security considerations
- Trust boundary: the worker only caches and serves same-origin files listed at build time, and only intercepts same-origin GETs. Cross-origin requests are not intercepted, so it cannot become a proxy.
- Scope is the base path `/`. `sw.js` is served from the origin root by `vite preview`, so no `Service-Worker-Allowed` header is needed.
- No secrets, no logging, no telemetry (REQ-058.1). No `postMessage` channel.
- New dependencies: none (Q-1).
- Cache poisoning: files come only from the same origin over the app's own scope. The cache name is tied to the build's content hash.
- Randomness: N/A.

## 9. Non-functional
- Precache size: about 0.7 MB today (JS 611 kB + CSS + jpg + worker). It is cached once per build.
- The AC4 check builds in about 0.3 s (measured `npm run build`). The whole acceptance test is expected to take under 10 s, so it runs every push in the sweeps.
- The offline e2e (A-7) is expected to take under 30 s per browser. The builder measures it and records the time in the notes.
- No change to first-render timing: registration happens after `load`.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, open http://localhost:4173 in Chrome, wait until DevTools → Application → Service workers shows `sw.js` activated, then tick Network → Offline and reload. Home opens, and a game, hints, a review and the Session Report all work.
- New tests: `e2e/offline.spec.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04; `tests/pwa/precache.acceptance.test.ts` → SPEC-05; `tests/pwa/precache.test.ts` → SPEC-06; `tests/pwa/service-worker.test.ts` → SPEC-07; `tests/pwa/register-service-worker.test.ts` → SPEC-08.
- e2e determinism: `waitForServiceWorkerControl` uses `page.evaluate` that awaits `navigator.serviceWorker.ready`. If `controller` is null it then awaits a single `controllerchange` event. This is event-based, with no polling timers, so it is safe with the paused clock. The context goes offline only after that resolves.
- Judge end-to-end: `npm run build && npm run preview`. In Chrome, load once, confirm the worker is activated and Cache Storage has `tlh-precache-<hash>` with every file in `dist/` except `sw.js`. Go offline and reload: the splash, then Home. Start a 6-max cash game, use Hint and the review for a few hands, then Leave table: the report shows and is in IndexedDB. Back online, run `npx playwright test e2e/offline.spec.ts` and `npx vitest run tests/pwa`.

## 11. Open questions
- None. Q-1 resolved: hand-written service worker plus in-repo Vite plugin, no new dependency (auto-accepted 2026-12-01; see `doit/TASK-13.4/qa.md`).

## 12. Clarifications log
See `doit/TASK-13.4/qa.md`.
