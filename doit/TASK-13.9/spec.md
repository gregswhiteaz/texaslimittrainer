# Spec: TASK-13.9 — Reach Home within 3 seconds on a repeat launch

Status: READY (no questions; 2026-12-02)
Task: TASK-13.9 · Parent/epic: TASK-13 · Requirements: REQ-055 (REQ-055.4), REQ-053 (REQ-053.1) · Dream: limit-holdem-trainer

## 1. Summary
REQ-055.4 asks for a repeat launch to reach an interactive Home within 3 s at the 95th percentile. REQ-053.1
asks for the same with 100,000 stored hands. This task adds an opt-in Playwright timing test for both. It
launches the real production build (CSP build on 4174) 200 times from the service-worker cache and reports the
p95 time from navigation start to the moment the Home menu has settled. The app already meets the bound by a
wide margin, so no app code changes. Measured before writing the bound on 2026-12-02 (this Mac, Apple silicon,
200 launches each, production CSP build): Chromium p95 75.2 ms with an empty store and 84.0 ms with 100,000
hands; WebKit p95 91.0 ms and 97.0 ms.

## 2. Scope
- In scope:
  - `e2e/launch-speed.spec.ts`: one fast wiring test that runs on every push, and two opt-in timing tests
    (`TLH_SLOW_TESTS=1`, `npm run e2e:slow`), one with an empty store and one with 100,000 hands.
  - Pure report helpers in `tests/support/launch-speed.ts`, with unit tests.
  - A shared in-page 100,000-hand seeder in `e2e/support/hand-records.ts`.
  - Add the new spec to the `e2e:slow` script. Update the service-worker and port comments in
    `playwright.config.ts`. Add a "Launch time" section to `docs/ui/splash.md`.
- Not doing:
  - No change under `src/`: no app code, no performance marks, no test hooks. The app already meets the bound.
  - No timing bound in `npm test`, `npm run e2e` or CI. Only the wiring test runs on every push.
  - No cold-launch (first visit) or browser-process-start timing. No timing of other screens (TASK-13.10 owns
    "every screen with 100,000 hands").
  - No new webServer, port, dependency or npm script. No edits to any locked test. `e2e/statistics-speed.spec.ts`
    keeps its own private seeder copy.
  - No new Table timers.
- Scope budget: files=7, lines=280

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | A "launch" is opening `/` in a new page of a browser context that already has the service worker active and controlling. "Installed app" is that origin with its service worker installed. Browser process start is not timed. | yes | Decision-10: the app is served locally, not installed from a store. Playwright cannot open a standalone installed-PWA window. Process start is outside the app's control. | Launch a new browser per sample (times the browser, not the app); a persistent context reopened per sample (much slower, same app path). |
| A-2 | "Launch" starts at navigation start (`performance.now()` = 0 in the new page). "Home interactive" ends at the first DOM mutation where `nav[aria-label="Main menu"]` exists and its `data-paused` is `none` or `shown`. By then the splash has gone (strategy loaded, database open) and the paused-session read has settled, so New game and any Resume entry are clickable. | yes | `data-paused` is the project's existing "Home has settled" signal (`src/ui/home/HomeScreen.tsx:90`, `e2e/statistics-speed.spec.ts:27`). The splash waits for strategy and storage (`src/ui/splash/launch.ts:10-14`), and App reads the paused session after the splash (`docs/ui/splash.md:20-22`). | Also wait for the Last-session read (no DOM marker for "no report"); stop at the first paint of the heading (before Home can be used). |
| A-3 | The timing tests run on the real production build with the CSP (`http://localhost:4174`, already served by `playwright.config.ts:29-35`), with `serviceWorkers: 'allow'`. | yes | It is the build a user runs (Decision-10). Init scripts work on it (`e2e/privacy.spec.ts:204`). No new server is needed. | The CSP-free 4173 build (also has `sw.js`, but it is not the production build). |
| A-4 | The 3.0 s bound is enforced in both Chromium and WebKit. REQ-055 names Chrome, but WebKit measured 97 ms p95 at 100,000 hands, about 30 times under the bound. | yes | It costs under a minute per browser, and only in the opt-in group. It also catches a Safari-only regression. | Chromium only, as `e2e/statistics-speed.spec.ts:164` does (A-1 of TASK-11.12). |
| A-5 | The 100,000-hand store is the TASK-11.12 A-2 layout: 400 sessions × 250 hands, cloned from real played hands. All sessions but the last are ended, and the last is paused. No reports are seeded. It is written raw at schema v6, the current version (`src/storage/hand-store.ts:76`), after the first visit has opened the database, so no migration is pending at any launch. | yes | It reuses `statsScaleLayout`/`scalePools`/`scaleSessionRecord` (`tests/support/statistics-speed.ts:54-104`), and the paused session makes Home's paused-session read run against the large store. | A synthetic single-record clone (less realistic); seeding reports too (Home's report read is outside the "interactive" end point, A-2). |
| A-6 | The in-page seeder `seedScaleHands` is copied into `e2e/support/hand-records.ts` as an export. The private copy in the locked `e2e/statistics-speed.spec.ts:88-118` stays as it is. | yes | Locked tests are never edited. A shared export lets TASK-13.10 reuse it. | Leave the copy private in the new spec (two private copies). |
| A-7 | All 200 launches are samples. No warm-up launch is dropped, because the first visit already installed the service worker and opened the database. | yes | This matches "repeat launch" exactly. The measured spread is small (max 98 ms). | Drop one warm-up launch, as TASK-11.12 does for its summary build. |

## 3. Current system
- Launch path: `src/main.tsx:16-30` starts the advice worker, renders `AppRoot` and registers the service worker
  after `load` (production only, `src/pwa/register-service-worker.ts:10-16`). `AppRoot` shows the splash until
  `launchReady()` settles (`src/ui/AppRoot.tsx:84-108`). `launchReady` waits for the strategy load and the
  database open with every due migration together (`src/ui/splash/launch.ts:10-14`). App then reads the paused
  session (`src/ui/App.tsx:204-208`), and Home's menu flips `data-paused` from `loading` to `none`/`shown`
  (`src/ui/home/HomeScreen.tsx:87-91`).
- Service worker: cache-first from a versioned precache. Navigations get the cached `index.html`
  (`src/pwa/service-worker.js:56-70`), so a repeat launch makes no network round trip.
- Playwright: `playwright.config.ts:12-14` blocks service workers by default (only `e2e/offline.spec.ts`,
  `e2e/privacy.spec.ts` and `e2e/update.spec.ts` allow them, per the comment). The webServers are 4173
  (CSP-free), 4174 (`dist-csp`, the production build with the CSP) and 4175/4176 (update server,
  `playwright.config.ts:22-46`). The projects are chromium and webkit at 1280×720.
- Opt-in timing convention: `const SLOW = process.env.TLH_SLOW_TESTS !== '1'` plus `test.skip(SLOW, …)`
  (`e2e/statistics-speed.spec.ts:19-24`). Timing specs are listed in the `e2e:slow` script (`package.json`
  scripts). The in-page timer pattern is a MutationObserver plus a requestAnimationFrame check that resolves
  `performance.now()` at the first matching moment (`e2e/statistics-speed.spec.ts:39-66`).
- Existing code to reuse:
  - `tests/support/bot-speed.ts:22` → `p95(timesMs)`, the nearest-rank p95 every timing story uses.
  - `tests/support/statistics-speed.ts:54-104` → `statsScaleLayout`, `scalePools`, `scalePoolKey`,
    `scaleSessionRecord` for the 100,000-hand layout.
  - `e2e/support/hand-records.ts:84` → `seedStoredSessions` (in-page, v6).
  - `e2e/support/offline.ts:12` → `waitForServiceWorkerControl(page)` for the first visit.
  - `e2e/support/offline.ts:52` → `recordNetwork(page)` for the same-origin check.
  - `tests/support/statistics-speed.ts:27-36` → the report/limit-check wording to mirror.
- Locked-test sweep: the 496 files in `doit/*/state.json` `locked_tests` were checked against every file this
  task touches. `package.json` scripts are read by `tests/toolchain/test-groups.acceptance.test.ts` (only the
  `test:unit`/`test:sweeps`/`test:tooling` groups; the new `tests/support/launch-speed.test.ts` falls into
  `test:unit` like `tests/support/statistics-speed.test.ts`). `playwright.config.ts` is read by
  `tests/ci/ci-shards.acceptance.test.ts:162,203` (only the project names and the html reporter, both
  unchanged). Its e2e shard check lists tests dynamically, so a new spec is covered. `e2e/offline.spec.ts`,
  `e2e/privacy.spec.ts`, `e2e/update.spec.ts` and `e2e/statistics-speed.spec.ts` are not edited, and each runs in
  its own browser context. **No locked test is broken by this change.**

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Measure in the test with an init script, not with an app-side `performance.mark`. | Add a mark in `HomeScreen` when `data-paused` settles. | No `src/` change and no test hook in the app (the splash's convention, `docs/ui/splash.md:63-67`). Init scripts run under the production CSP. | no | n/a |
| D-2 | The timing bound lives only in the opt-in slow group. One fast wiring test (2 launches, no bound) runs on every push. | Bound on every push. | Standing user rule: speed checks are opt-in unless a requirement says every push. REQ-055 does not. | no | n/a |
| D-3 | Every sample must be served by the service worker (`navigator.serviceWorker.controller.scriptURL` = `<origin>/sw.js`). Otherwise the test fails rather than timing a network launch. | Time whatever happens. | AC#1's Given is "files cached". A silent fallback to the network would measure the wrong thing. | no | n/a |

## 5. Design

### Files to create / modify
- `e2e/launch-speed.spec.ts` — new: the wiring test and the two opt-in timing tests (SPEC-01, 02, 03, 04).
- `tests/support/launch-speed.ts` — new: `LAUNCH_LIMIT_MS`, `LAUNCH_SAMPLES`, `launchReport`, `slowLaunches`.
- `tests/support/launch-speed.test.ts` — new: unit tests for the helpers (SPEC-05).
- `e2e/support/hand-records.ts` — modify: export `seedScaleHands` (A-6).
- `package.json` — modify: append `e2e/launch-speed.spec.ts` to the `e2e:slow` file list.
- `playwright.config.ts` — modify comments only: list `e2e/launch-speed.spec.ts` among the specs that allow
  service workers, and say it also uses 4174.
- `docs/ui/splash.md` — modify: a "Launch time (TASK-13.9, REQ-055.4)" section, plus a line under "Tests".

### Components, interfaces and data
- `tests/support/launch-speed.ts` (pure, Node-importable, no DOM):
  - `export const LAUNCH_LIMIT_MS = 3000;`
  - `export const LAUNCH_SAMPLES = 200;`
  - `export function launchReport(label: string, timesMs: readonly number[], limitMs: number): string` →
    `` `Repeat launch (${label}): p95 ${p95(timesMs).toFixed(2)} ms over ${timesMs.length} launches (limit ${limitMs} ms)` ``.
  - `export function slowLaunches(label: string, timesMs: readonly number[], limitMs: number): string[]` →
    `` [`Repeat launch (${label}): p95 ${value.toFixed(2)} ms > ${limitMs} ms`] `` when `p95 > limitMs`, else
    `[]`. A p95 equal to the limit passes.
  - Both throw `p95`'s `RangeError` for an empty or non-finite list (`tests/support/bot-speed.ts:23-24`).
- `e2e/support/hand-records.ts`:
  `export async function seedScaleHands({ pools, sessions }: { pools: Record<string, unknown[]>; sessions: { sessionId: string; startedAt: number; hands: number; pool: string }[] }): Promise<void>`.
  It runs in the page and behaves exactly like the private copy at `e2e/statistics-speed.spec.ts:88-118`: it
  opens `tlh-trainer` at v6 and runs one `readwrite` transaction on `hands` per session. Hand `i` (0-based) is
  `{ ...structuredClone(pool[i % length]), sessionId, handNumber: i + 1, completedAt: ISO(startedAt + (i + 1) s) }`.
  It closes the database at the end.
- `e2e/launch-speed.spec.ts` internals:
  - `test.use({ serviceWorkers: 'allow', baseURL: 'http://localhost:4174' })` at file level.
  - `watchHomeInteractive()` is an init script added with `context.addInitScript`. It sets
    `window.__tlhHomeInteractive` to a Promise<number>. The Promise resolves with `performance.now()` at the
    first MutationObserver callback (observing `document`, `childList`, `subtree`, `attributes`) or animation
    frame where `nav[aria-label="Main menu"]` exists and its `data-paused` is not `loading`.
  - `firstVisit(context)`: opens a page at `/`, waits for `waitForServiceWorkerControl` to return
    `{ scriptURL: 'http://localhost:4174/sw.js', state: 'activated' }`, waits for the menu to settle, and keeps
    the page open (the caller seeds through it if needed), then closes it.
  - `timedLaunch(context)`: opens a new page, then `goto('/')`. It asserts the menu's `data-paused` matches
    `/^(none|shown)$/` (Playwright expect, default timeout) and that the controller's `scriptURL` is
    `http://localhost:4174/sw.js`. It reads `window.__tlhHomeInteractive`, closes the page and returns the
    number.
  - `countHands()`: in-page `IDBObjectStore.count()` on `tlh-trainer/hands`.

### Rules and algorithms
- p95 is the nearest-rank p95 from `tests/support/bot-speed.ts:22`. For 200 samples it is the 190th smallest.
- Worked example: for 200 times whose 190th smallest is 84.0, `slowLaunches('chromium, empty store', times, 3000)`
  returns `[]`. `launchReport` prints
  `Repeat launch (chromium, empty store): p95 84.00 ms over 200 launches (limit 3000 ms)`.
- Labels are `` `${browserName}, empty store` `` and `` `${browserName}, 100,000 hands` ``.
- Each timing test prints `launchReport(...)` and a `median/min/max` line with `console.log`, then asserts
  `slowLaunches(...)` equals `[]`.

### Error handling and configuration
- A launch not served by the service worker fails the test with the controller assertion (D-3).
- A launch that never settles Home (for example the splash failure state) fails on the `data-paused`
  expectation instead of hanging.
- Timing tests use `test.setTimeout(600_000)`. The measured run is under 1 minute per browser, including about
  15 s of seeding.
- There is no environment override of the limit. The bound is fixed at 3000 ms (REQ-055.4).

## 6. Behaviour specification

### SPEC-01: A repeat launch is served by the service worker and records its time to Home (every push)
- Verifies: AC#1, DoD#2, DoD#9
- Behaviour: Given a fresh context on `http://localhost:4174` with service workers allowed and the
  `watchHomeInteractive` init script, after one first visit that leaves `sw.js` active and controlling, When `/`
  is launched once in a new page, Then three things hold. The new page's controller is
  `http://localhost:4174/sw.js`. The menu's `data-paused` is `none` (empty store). `window.__tlhHomeInteractive`
  resolves to a finite number greater than 0. Every request the launch page made has origin
  `http://localhost:4174`. This test is not skipped without `TLH_SLOW_TESTS` and asserts no time bound. It runs
  in Chromium and WebKit.
- Verification: acceptance `e2e/launch-speed.spec.ts::a repeat launch is served by the service worker and records its time to Home`

### SPEC-02: 200 repeat launches reach Home within 3.0 s at p95 (opt-in)
- Verifies: AC#1, DoD#1, DoD#2
- Behaviour: Given the SPEC-01 setup with an empty store and `TLH_SLOW_TESTS=1`, When `/` is launched
  `LAUNCH_SAMPLES` (200) times, each in a new page that is closed afterwards, Then every launch is controlled by
  `sw.js` and settles with `data-paused` `none`. The test logs
  `Repeat launch (<browser>, empty store): p95 <x.xx> ms over 200 launches (limit 3000 ms)`, and
  `slowLaunches` returns `[]` (p95 ≤ 3000 ms). Without `TLH_SLOW_TESTS=1` the test is skipped with the reason
  `timing check: run npm run e2e:slow`. It runs in Chromium and WebKit (A-4).
- Verification: acceptance `e2e/launch-speed.spec.ts::200 repeat launches reach Home within 3.0 s at the 95th percentile`

### SPEC-03: With 100,000 stored hands, 200 repeat launches still reach Home within 3.0 s at p95 (opt-in)
- Verifies: AC#2, DoD#1, DoD#2
- Behaviour: Given the SPEC-01 setup and `TLH_SLOW_TESTS=1`, where the first-visit page seeded the A-5 layout
  (`seedStoredSessions` with 400 session records, then `seedScaleHands`) and `countHands()` returns exactly
  100000, When `/` is launched 200 times as in SPEC-02, Then every launch is controlled by `sw.js`. Every launch
  settles with `data-paused` `shown` (the last session is paused). Every request has origin
  `http://localhost:4174`. The test logs
  `Repeat launch (<browser>, 100,000 hands): p95 <x.xx> ms over 200 launches (limit 3000 ms)`, and
  `slowLaunches` returns `[]`. Without `TLH_SLOW_TESTS=1` it is skipped with the same reason. It runs in
  Chromium and WebKit.
- Verification: acceptance `e2e/launch-speed.spec.ts::100,000 stored hands still reach Home within 3.0 s at the 95th percentile over 200 launches`

### SPEC-04: The timing tests run on demand from the slow group
- Verifies: DoD#1
- Behaviour: Given `package.json`, When `npm run e2e:slow` runs, Then its file list includes
  `e2e/launch-speed.spec.ts`, and SPEC-02 and SPEC-03 run (not skipped) in both projects and pass. `npm run e2e`
  without the variable runs only SPEC-01 from this file. The p95 lines printed for Chromium and WebKit are
  recorded in the task's implementation notes as the reference-machine results.
- Verification: command `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts`

### SPEC-05: Report helpers format and judge the p95
- Verifies: DoD#2
- Behaviour: Given `LAUNCH_LIMIT_MS` = 3000 and `LAUNCH_SAMPLES` = 200, When `launchReport('chromium, empty store', times, 3000)` runs on 200 times whose 190th smallest is 84, Then it returns `Repeat launch (chromium, empty store): p95 84.00 ms over 200 launches (limit 3000 ms)`. `slowLaunches` returns `[]` for p95 3000 (boundary) and `['Repeat launch (webkit, 100,000 hands): p95 3000.50 ms > 3000 ms']` for p95 3000.5. Both throw `RangeError` for `[]` and for a list containing `NaN`.
- Verification: unit `tests/support/launch-speed.test.ts`

### SPEC-06: Project checks
- Verifies: DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#10, DoD#11
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors. The golden-spot suite
  (`tests/golden/`) is inside `npm test`, and the coverage thresholds hold. Nothing under `src/` changes, so the
  engine/bots/advice/stats import boundary is unchanged and its lint passes. `npm run playtest -- --hands 10000`
  reports 0 invariant violations (no engine change; run as the standing check). DoD#10 is N/A: there is no
  strategy content. CI is green on `doit/TASK-13.9`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run playtest -- --hands 10000`

### SPEC-07: No screen added or changed
- Verifies: DoD#8, DoD#13
- Behaviour: No screen or dialog is added or changed (no `src/` diff), so DoD#8 and DoD#13 need no new screen
  test. The existing Home and offline flows (`e2e/home.spec.ts`, `e2e/splash.spec.ts`, `e2e/offline.spec.ts`,
  `e2e/privacy.spec.ts`) still pass in Chromium and WebKit, including their axe checks and offline relaunch.
- Verification: command `git diff --exit-code main -- src && npx playwright test e2e/home.spec.ts e2e/splash.spec.ts e2e/offline.spec.ts e2e/privacy.spec.ts e2e/launch-speed.spec.ts`

### SPEC-08: Documentation
- Verifies: DoD#12
- Behaviour: `docs/ui/splash.md` gains "Launch time (TASK-13.9, REQ-055.4)". It covers what is timed (A-1, A-2),
  the build and port (A-3), the 100,000-hand seed (A-5), how to run it (`npm run e2e:slow` or
  `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts`) and the recorded p95 results. Its "Tests"
  list names `e2e/launch-speed.spec.ts` and `tests/support/launch-speed.test.ts`. The story doc is published with
  `backlog doc create`.
- Verification: manual `review docs/ui/splash.md and the published Backlog doc`

## 7. Edge cases
- Service worker not yet controlling (registration races `load`): the first visit waits for control (SPEC-01).
  Every timed launch asserts control (D-3).
- Splash failure or a migration screen instead of Home: the `data-paused` expectation fails the launch with a
  clear message instead of a hang (§5 Error handling).
- Pending migration: N/A by construction. The first visit opens the database at the current v6, and seeding
  writes at v6 (A-5).
- Boundary p95 = 3000 ms passes and 3000.5 fails (SPEC-05).
- Empty or non-finite sample list: `RangeError` (SPEC-05).
- Concurrency with other specs: each test has its own browser context, so its service worker, caches and
  IndexedDB are separate. Port 4174 is shared read-only with `e2e/privacy.spec.ts`.
- Interruption, permissions, duplicates: N/A. The test only reads the app and seeds its own context.

## 8. Security considerations
- No new trust boundary or input. The tests seed their own context's IndexedDB with fixtures.
- No new dependencies. No secrets.
- No new network requests: SPEC-01 and SPEC-03 assert that every request is same-origin (DoD#9).
- The production CSP is unchanged and exercised (A-3). Randomness: N/A.

## 9. Non-functional
- REQ-055.4 target: p95 launch-to-Home-interactive ≤ 3000 ms over 200 repeat launches, with an empty store and
  with 100,000 hands, in Chromium and WebKit.
- It is measured by `e2e/launch-speed.spec.ts` (opt-in). Baseline on 2026-12-02 (this Mac, production CSP
  build): Chromium 75.2 / 84.0 ms, WebKit 91.0 / 97.0 ms p95 (empty / 100,000 hands). **The app already meets
  3 s.**
- Every-push cost: SPEC-01 adds about 2 page loads per browser (a few seconds). The slow group gains under
  1 minute per browser.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts` (manual: `npm run build -- --outDir dist-csp --emptyOutDir && npm run preview -- --outDir dist-csp --port 4174`, open http://localhost:4174 once, then close and reopen the tab)
- New tests (path → SPEC ids):
  - `e2e/launch-speed.spec.ts` → SPEC-01, 02, 03, 04
  - `tests/support/launch-speed.test.ts` → SPEC-05
- Judge's end-to-end scenario: run `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts` and read the
  four `Repeat launch (...)` p95 lines (each ≤ 3000 ms). Then run `npx playwright test e2e/launch-speed.spec.ts`
  without the variable: only the wiring test runs, and the two timing tests show as skipped. Manually, open
  http://localhost:4174 in Chrome. Then DevTools → Application → Service workers shows `sw.js` activated. Close
  the tab, reopen it, and Home appears at once.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-13.9/qa.md`.
