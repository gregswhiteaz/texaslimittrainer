# Spec: TASK-13.8 — Get new versions at the next launch, never mid-session

Status: READY (approved 2026-12-01)
Task: TASK-13.8 · Parent/epic: TASK-13 · Requirements: REQ-065 (REQ-065.2, REQ-065.3) · Dream: limit-holdem-trainer

## 1. Summary
The service worker from TASK-13.4 already waits instead of taking over (no `skipWaiting`). This task proves that
behaviour end to end and finishes the update experience. While version N runs, version N+1 downloads in the
background and waits. N keeps running with no reload until the app is closed. The next launch runs N+1, and Home
shows "Updated to version N+1" once. The last-run version is kept in the `meta` store. Two fixes ship with it:
the install fetches bypass the HTTP cache (`cache: 'reload'`, AC#8), and a database newer than the running build
(`VersionError`) shows a "reload to get the latest version" screen instead of Home over failing storage, and
writes nothing (AC#7). A new isolated e2e server serves build N and then build N+1 at one origin, so the whole
update can be tested locally (decision-10: nothing is published).

## 2. Scope
- In scope:
  - `src/pwa/service-worker.js`: install precaches `new Request(url, { cache: 'reload' })` for every file (AC#8).
  - `src/storage/app-version-record.ts` (new): the `meta` key and record for the last-run version (Q-4), its
    parser and the reader and writer interfaces. `src/storage/hand-store.ts`: `readLastRunVersion` and
    `writeLastRunVersion` on the app store.
  - `src/pwa/update-notice.ts` (new): `checkUpdate(store, current)` and the once-per-page-load
    `launchUpdateNotice()`.
  - `src/ui/home/HomeScreen.tsx`: an optional `updatedTo` prop and the notice line. `src/ui/App.tsx`: reads the
    notice after launch and passes it to the first Home. `src/ui/styles.css`: `.home-update`.
  - AC#7: `NewerDataError` in `src/storage/migrations.ts`. `src/ui/splash/launch.ts` turns a `VersionError` from
    the storage open into it. `src/ui/AppRoot.tsx` shows the new `src/ui/error/NewerDataScreen.tsx`.
  - Test infrastructure: `vite.config.ts` reads an optional `TLH_E2E_APP_VERSION` override (A-8).
    `tools/e2e/update-server.ts` (request logic) and `tools/e2e/serve-updates.ts` (entry) form a small `node:http`
    static server on ports 4175 and 4176. A third `webServer` entry in `playwright.config.ts` serves it. Add
    `dist-update` to the ignore lists in `.gitignore`, `.prettierignore` and `eslint.config.js`.
  - Tests listed in §10. Edits to two locked e2e specs, exactly as listed in D-7 (Q-5, Q-6).
  - Docs: `docs/ui/offline.md` (new "Updates" section and the e2e update server), `docs/ui/splash.md` (newer-data
    screen).
- Not doing:
  - `skipWaiting`, `clients.claim` changes, forced reloads, "update available, reload now" prompts or any
    message channel between page and worker.
  - Periodic update polling or any timer. No new Table timers (Q-3).
  - Semver comparison or a "you went back a version" message (A-1).
  - The `UpgradeBlockedError` and open-timeout cases from doc-257. AC#7 covers `VersionError` only; blocked and
    timed-out opens keep today's behaviour.
  - Changes to the 4173/4174 preview servers or to `e2e/offline.spec.ts`, `e2e/privacy.spec.ts` and the other
    TASK-13.4/13.5 locked tests.
  - Publishing or deploying anywhere (decision-10). New runtime or dev dependencies.
  - Manifest, icons and install (TASK-13.12).
- Scope budget: files=29, lines=1350

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The notice shows when a valid stored version exists and differs from `APP_VERSION` by string comparison. No semver ordering. | yes | The precache only ever serves the deployed build, so a "different" version is the newer one in practice. Versions such as `0.0.0` vs `0.0.0-rc` would need a semver library (new dependency). | Semver compare and stay silent on downgrade. |
| A-2 | The notice appears only after the new record is committed. If the read or the write rejects, no notice is shown, nothing else changes and one `console.error('App version could not be recorded', error)` is logged. | yes | "Once" stays true: a failed write shows the notice on a later launch rather than every launch. Same pattern as `requestPersistenceOnce` (`src/storage/persistent-storage.ts:38-58`). | Show the notice even if the write fails. |
| A-3 | A stored value that is not `{ version: <non-empty string> }` counts as "no earlier version". It is overwritten and no notice is shown. | yes | Same lenient-parse pattern as `parseActionLogPreference` (`src/storage/action-log-preference.ts:17-21`). | Show the notice on an invalid record. |
| A-4 | The check runs once per page load. `launchUpdateNotice()` memoises one promise (like `sharedHandStore`, `src/storage/hand-store.ts:677-680`), first called from `App`'s mount effect, which runs only after `launchReady` has resolved. So migrations always run first (AC#4), and the StrictMode double mount and Return Home remount do not repeat it. | yes | `launchReady` keeps its locked two-parameter signature (`tests/ui/launch.acceptance.test.ts`). | Do the check inside `launchReady` (changes a locked-tested function). |
| A-5 | The notice shows on Home until the user leaves Home in that launch. It does not come back on a later Home in the same launch. It has no dismiss button. | yes | Matches "shows … once". Adding a button would change Home's button count, which locked markup tests assert. | Show it on every Home of the launch; add a dismiss button. |
| A-6 | `launchReady` turns a storage rejection whose `name` is `'VersionError'` into `NewerDataError(cause)`, logs `console.error('Stored data is newer than this version', cause)` once, and rejects with it. This wins over a strategy failure, as `MigrationError` does (TASK-13.7 A-5). `NewerDataError` lives in `src/storage/migrations.ts` next to `MigrationError`, because `tests/ui/migration-error.acceptance.test.tsx:33-42` mocks `launch.ts` with only `launchReady`. | yes | `hand-store.ts` keeps rejecting with the raw `VersionError`, which locked storage tests assert (`tests/storage/hand-store.test.ts:81-86`, `tests/storage/migrations.test.ts:237-245`, `tests/storage/resume.acceptance.test.ts:236-247`). | Wrap in `hand-store.ts` (breaks those tests). |
| A-7 | The e2e update server is one Node process (`node:http`, no dependency) listening on 4175 (Chromium project) and 4176 (WebKit project). Each port has its own "deployed" build, starting at `n`. A spec deploys with `POST http://localhost:<port>/__e2e/deploy?build=n\|n1` from the Node side (Playwright `request`), never from the page. Every file is served with `Cache-Control: public, max-age=31536000` to model a long-max-age host (AC#8). | yes | Per-port state keeps the two projects isolated when they run in parallel locally. CI runs one project per job (`.github/workflows/ci.yml:80`). The 4173/4174 servers stay untouched. Builds take about 0.3 s each (measured with `vite build`), so the extra webServer adds almost no start-up time. | A file-based switch; `127.0.0.1` vs `localhost` origins; building inside the spec. |
| A-8 | `vite.config.ts` uses `process.env.TLH_E2E_APP_VERSION` when it is set and non-empty, else `pkg.version`, for `__APP_VERSION__`. The e2e builds are `1.0.0` (N) into `dist-update/n` and `1.0.1` (N+1) into `dist-update/n1`, both with the production CSP (no `TLH_E2E_NO_CSP`). | yes | Same pattern as `TLH_E2E_NO_CSP` (`vite.config.ts:10-12`). A version change also changes the JS bundle, so `sw.js`'s precache version differs and the browser sees an update. | Copy build N and rewrite strings (brittle). |
| A-9 | In the e2e, "the service worker detects it" is the test calling `registration.update()` in the page. That is the same soft-update check the browser runs at every launch (`register()`) and navigation. | yes | Deterministic; it needs no app hook. Q-3 chose browser-only checks. | A visibility-change hook in the app (Q-3 B). |
| A-10 | `e2e/update.spec.ts` runs in the normal suite. The builder measures it and records the time; it should stay under ~30 s per project on the paused clock (11 hands, as in `e2e/privacy.spec.ts`). | yes | It is a functional check, not a speed check. | Slow group if it measures above ~30 s. |
| A-11 | Install keeps `cache.addAll`, but now gives it `Request` objects: `cache.addAll(PRECACHE_FILES.map((file) => new Request(urlOf(file), { cache: 'reload' })))`. One failed file still fails the whole install. | yes | `addAll` is atomic, which keeps TASK-13.4's install-fails rule (`docs/ui/offline.md` "Cache rules"). | Per-file `fetch` + `put` (loses atomicity). |

## 3. Current system
- Version string (E12-S01 = TASK-12.1): `vite.config.ts:14` inlines `__APP_VERSION__` from `package.json`
  (`"version": "0.0.0"`). `src/ui/app-version.ts:4` exports `APP_VERSION`, and `versionText` gives
  `Version <x>` (`:7-9`). Settings shows it in `src/ui/settings/SettingsScreen.tsx:239`, both on the Settings screen
  and in the table's Settings overlay (`src/ui/settings/SettingsDialog.tsx:96`).
- Service worker (TASK-13.4): `src/pwa/service-worker.js:28-30` installs with `cache.addAll(urls)` (HTTP cache not
  bypassed: AC#8 gap). `:32-45` activates by deleting other `tlh-precache-*` caches and calling `clients.claim()`.
  There is no `skipWaiting`, so a new worker waits while any client of the old one is open. That is the AC#1/#2
  behaviour already; this task proves it. `src/pwa/register-service-worker.ts:10-16` registers after `load` in
  production. A `register()` of an existing registration triggers the browser's update check.
  `tools/pwa/precache-plugin.ts:20-28` makes the precache version a content hash, so any changed output file yields
  a new `sw.js`. `readPrecacheList` (`:49-54`) reads a built `sw.js`'s file list.
- Storage: the `meta` store (`src/storage/migrations.ts:14`) holds out-of-line records. Pattern to copy:
  `src/storage/action-log-preference.ts` (key, reader/writer interfaces, lenient parser) wired in
  `src/storage/hand-store.ts:636-647`. `trendData` reads every `meta` value and ignores the ones that fail
  `parseTrendSummary` (`hand-store.ts:337-351`), so a new record is safe there. Reset data clears every store
  (`hand-store.ts:648-668`).
- Launch: `src/ui/splash/launch.ts:9-22` runs the strategy load and `sharedHandStore().ready()` (all migrations)
  together. Today any non-migration storage error, including `VersionError`, is logged ("Stored data could not be
  opened") and Home opens over failing storage. That is the AC#7 gap. `hand-store.ts` `opened()` rejects with the
  raw `request.error` when no upgrade ran (`onerror`, about `:146-152`). `src/ui/AppRoot.tsx:76-95,115-121` branches
  on `MigrationError` and renders `MigrationErrorScreen` first. `src/ui/error/MigrationErrorScreen.tsx` is the
  screen pattern: `useHeadingFocus(true)`, `.screen.error-screen`, exported text constants, no controls.
- `main.tsx:25` `requestPersistenceOnce` only writes after a successful read
  (`src/storage/persistent-storage.ts:38-54`), so it writes nothing when the open fails with `VersionError`.
- Home: `src/ui/home/HomeScreen.tsx` takes optional props, and locked markup tests render it without new props
  (`tests/ui/home.acceptance.test.tsx:12-29` counts buttons, `<nav>` and `<img>`). `App.tsx:520-560` renders it.
- e2e: `playwright.config.ts` blocks service workers by default and runs servers on 4173 (CSP-free) and 4174
  (`dist-csp`, real CSP). `e2e/support/offline.ts` has `waitForServiceWorkerControl`, `relaunchOffline` and
  `recordNetwork`. `e2e/privacy.spec.ts:195-250` plays a session under the production CSP with the paused clock,
  replay and seating stubs. `e2e/support/hand-records.ts:163-165` `readAllStores` opens with version **6**
  hard-coded, so it would itself hit `VersionError` on a v7 database. The AC#7 e2e needs a version-less open
  (the `storedRecord` pattern, `e2e/persistent-storage.spec.ts:47-74`).
- Tests run with Vitest (`npm test`, happy-dom/fake-indexeddb per file) and Playwright (`npm run e2e`, Chromium +
  WebKit). Lint = sync-copies + ESLint + Prettier; `tools/**/*.ts` must stay erasable-syntax TS
  (`tools/lint/type-stripping.js`), because Node runs it directly.
- Existing code to reuse:
  - `src/storage/action-log-preference.ts` → template for `app-version-record.ts`.
  - `src/ui/error/MigrationErrorScreen.tsx` and `.error-screen` CSS → template for `NewerDataScreen`.
  - `tools/pwa/precache-plugin.ts` `readPrecacheList`, `listOutputFiles` → N's file list in the e2e.
  - `e2e/support/offline.ts`, `e2e/support/paused-clock.ts`, `e2e/support/table-harness-bundle.ts`,
    `e2e/support/table-locators.ts`, `e2e/support/hand-records.ts` (`header`, `handOver`, `storedRecords`),
    `e2e/support/axe.ts` → the update e2e.
  - `tests/ui/migration-error.acceptance.test.tsx` harness (fake-indexeddb, `v8.serialize` snapshot, mocked
    `launch` and `App`) → `tests/ui/newer-data.acceptance.test.tsx`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Last-run version stored in `meta` under key `appVersion` as `{ version: string }`. | localStorage; a `settings` field | The story says "app meta". Reset data clears it with everything else. | yes | Approved by user (Q-4; auto-accepted 2026-12-01) |
| D-2 | Home notice: one line `Updated to version <x>` as `<p class="home-update" role="status">` between header and menu, one text node; shown until the user leaves Home that launch; no dismiss button. | dismissable banner; "see what's new" text | The AC fixes the wording. | yes | Approved by user (Q-1; auto-accepted 2026-12-01) |
| D-3 | Newer-data screen: heading `A newer version of TLH Trainer is needed`; paragraphs `Your data was saved by a newer version of TLH Trainer than this one.` and `Nothing was changed. Close TLH Trainer and open it again, or reload the page, to get the latest version.`; no controls. | Reload button; shorter text | Matches TASK-13.7 Q-3; a Reload button could loop while an old worker controls the only tab. | yes | Approved by user (Q-2; auto-accepted 2026-12-01) |
| D-4 | Update detection relies on the browser's own checks; the app adds no trigger. | visibility hook; interval | No timers, no new code path. | yes | Approved by user (Q-3; auto-accepted 2026-12-01) |
| D-5 | A separate e2e update server (ports 4175/4176, `dist-update/`) with per-port deploy state (A-7). | swapping `dist/` behind 4173 | Keeps the existing servers and every locked spec untouched; the two browser projects can't race. | no | n/a |
| D-6 | `VersionError` → `NewerDataError` in `launchReady`; `AppRoot` shows `NewerDataScreen` ahead of everything except the migration screen. | wrap in hand-store | Locked storage tests assert the raw `VersionError` (A-6). | no | n/a |
| D-7 | Locked-test edits (only these two; no other locked test changes). (a) `e2e/last-config.spec.ts`, owner TASK-2.10, test `a fresh install shows cash game, 6 players, $4 / $8, the mixed seats and rapid`, lines 213-215. Old: `for (const value of await page.evaluate(readStore, 'meta')) { expect(Object.keys(value as object)).toEqual(['granted']); }` → New: the same loop, with first line `if (Object.keys(value as object).join() === 'version') continue; // TASK-13.8 Q-5: the appVersion record` before the unchanged `expect`. (b) `e2e/reset-data.spec.ts`, owner TASK-12.4. Four places. (b1) `launch()` helper, lines 130-132, old: `.poll(async () => (await allStores(page)).meta?.map(([key]) => key)).toEqual(['persistentStorage']);` → new: `.toEqual(['appVersion', 'persistentStorage'])` (the helper's doc comment gains "and the launch's appVersion record (TASK-13.8)"), so every test starts with both launch records committed and nothing below races. (b2) test `Cancel, Enter and Escape leave every stored record unchanged`, line 268, old expected sorted keys `['actionLog', 'lastConfig', 'persistentStorage']` → new `['actionLog', 'appVersion', 'lastConfig', 'persistentStorage']`. (b3) test `after a reset the next launch asks for persistent storage again`, line 331, old: `expect((await allStores(page)).meta).toEqual([['persistentStorage', { granted: true }]]);` → new: `expect(withoutAppVersion((await allStores(page)).meta)).toEqual([['persistentStorage', { granted: true }]]);`. (b4) same test, lines 343-345, old: `.poll(async () => (await allStores(page)).meta)` → new: `.poll(async () => withoutAppVersion((await allStores(page)).meta))` (expected value unchanged). Add one file-local helper next to `allStores`: `/** TASK-13.8 Q-6: every launch also stores meta['appVersion']. */ const withoutAppVersion = (meta: [IDBValidKey, unknown][] | undefined) => (meta ?? []).filter(([key]) => key !== 'appVersion');`. Line 337 (`meta` equals `[]` after reset) is unchanged. | localStorage (Q-4 alt.); explicit `appVersion` entries | Keeps each test's intent while allowing the new record. | yes | Approved by user (Q-5, Q-6; auto-accepted 2026-12-01) |

## 5. Design

### Files to create / modify
- `src/pwa/service-worker.js` — install with `cache: 'reload'` requests (A-11).
- `src/storage/app-version-record.ts` — `APP_VERSION_KEY`, `AppVersionReader`, `AppVersionWriter`, `parseAppVersionRecord`.
- `src/storage/hand-store.ts` — `readLastRunVersion`, `writeLastRunVersion` on `AppStore`; re-export the key.
- `src/storage/migrations.ts` — `NewerDataError`.
- `src/pwa/update-notice.ts` — `checkUpdate`, `launchUpdateNotice`, `updateNoticeText`.
- `src/ui/splash/launch.ts` — `VersionError` → `NewerDataError` (A-6).
- `src/ui/AppRoot.tsx` — `newerData` state and the `NewerDataScreen` branch.
- `src/ui/error/NewerDataScreen.tsx` — the AC#7 screen (D-3 text as exported constants `NEWER_DATA_HEADING`, `NEWER_DATA_MESSAGE`, `NEWER_DATA_ACTION`).
- `src/ui/home/HomeScreen.tsx` — `updatedTo` prop and notice line.
- `src/ui/App.tsx` — reads `launchUpdateNotice()` once and shows it on the first Home only (A-5).
- `src/ui/styles.css` — `.home-update`.
- `vite.config.ts` — `TLH_E2E_APP_VERSION` override (A-8).
- `playwright.config.ts` — third `webServer` (update server).
- `tools/e2e/update-server.ts` — pure request handling (`createUpdateServer`, `resolveFile`, `contentType`).
- `tools/e2e/serve-updates.ts` — entry: parses `--root` and `--ports`, listens.
- `.gitignore`, `.prettierignore`, `eslint.config.js` — ignore `dist-update`.
- `tests/pwa/service-worker.test.ts` — install assertion now expects `Request`s with `cache: 'reload'` (unlocked TASK-13.4 unit test; pass `Request` into the `vm` context).
- `tests/pwa/update-notice.acceptance.test.ts` — AC#4/#5/#6 against `openHandStore` on fake-indexeddb.
- `tests/pwa/update-notice.test.ts` — parser, `updateNoticeText`, failure paths.
- `tests/ui/home-update.acceptance.test.tsx` — Home markup with and without the notice.
- `tests/ui/newer-data.acceptance.test.tsx` — AC#7 through `AppRoot`.
- `tests/e2e-tools/update-server.test.ts` — server unit tests (paths, traversal, deploy switch, headers).
- `e2e/update.spec.ts` — AC#1–#5, #8 and offline relaunch, with build N → N+1.
- `e2e/newer-data.spec.ts` — AC#7 in the browser (4173), axe.
- `e2e/last-config.spec.ts` — locked (TASK-2.10); exactly the D-7(a) edit.
- `e2e/reset-data.spec.ts` — locked (TASK-12.4); exactly the D-7(b) edit.
- `docs/ui/offline.md`, `docs/ui/splash.md` — docs.

### Components, interfaces and data
- `src/storage/app-version-record.ts`
  ```ts
  export const APP_VERSION_KEY = 'appVersion';
  export interface AppVersionReader { readLastRunVersion(): Promise<string | null>; } // null: none/invalid (A-3)
  export interface AppVersionWriter { writeLastRunVersion(version: string): Promise<void>; } // strict durability
  export function parseAppVersionRecord(value: unknown): string | null; // non-array object with non-empty string `version`
  ```
  Record: `meta['appVersion'] = { version: '1.0.1' }` (D-1/Q-4). The writer puts it in one `meta` readwrite
  transaction with `durability: 'strict'`, like `writeActionLogCollapsed`.
- `src/pwa/update-notice.ts`
  ```ts
  /** Reads the last-run version, records `current` if it differs (or none is stored), and returns `current` when
   *  the app was updated from another stored version, else null. Rejects only if the read or write rejects. */
  export async function checkUpdate(store: AppVersionReader & AppVersionWriter, current: string): Promise<string | null>;
  /** Once per page load: checkUpdate(sharedHandStore(), APP_VERSION); never rejects (A-2). */
  export function launchUpdateNotice(): Promise<string | null>;
  export const updateNoticeText = (version: string): string => `Updated to version ${version}`;
  ```
- `src/storage/migrations.ts`: `export class NewerDataError extends Error { name = 'NewerDataError'; }`, with message
  `'Stored data is newer than this version'` and `cause`.
- `HomeScreen` prop: `readonly updatedTo?: string | null;` (undefined/null: no notice).
- `AppRoot` state gains `readonly newerData: boolean`. Render order: migration screen, then newer-data screen,
  then error screen, then App, then splash.

### Rules and algorithms
- `checkUpdate(store, current)`:
  1. `previous = await store.readLastRunVersion()`.
  2. If `previous === current` → return `null` (no write).
  3. `await store.writeLastRunVersion(current)`.
  4. Return `previous === null ? null : current`.
  Examples: none stored, current `1.0.1` → writes `1.0.1`, returns `null` (fresh install, AC#6). Stored `1.0.0`,
  current `1.0.1` → writes, returns `'1.0.1'` (AC#4). Stored `1.0.1`, current `1.0.1` → no write, `null` (AC#5).
  Stored `{ version: 3 }` → `null`, overwritten (A-3).
- `App`: on mount, `launchUpdateNotice().then(v => { if (!cancelled) setNotice(v) })`. `HomeScreen` gets
  `updatedTo={notice}` while the screen is the launch's first Home. Leaving Home sets the notice to `null` for the
  rest of the page load (A-5).
- Home markup with the notice (dry run with `react-dom/server`). Exactly this element sits between
  `</header>` and `<div class="home-body">`:
  `<p class="home-update" role="status">Updated to version 1.0.1</p>`.
  The text must be one string (`updateNoticeText(v)`). `{'Updated to version '}{v}` would render
  `Updated to version <!-- -->1.0.1`.
  Without the prop, Home's markup is byte-identical to today's.
- `.home-update`: `margin: 0; color: #a7aeb8; font-size: 15px;` (the first-use text colour, `styles.css:82-91`).
  It must fit at 1280×720 and at 320 px width.
- `launchReady`: in the storage-rejected branch, before the existing log, check
  `error !== null && typeof error === 'object' && (error as { name?: unknown }).name === 'VersionError'`. If so,
  `console.error('Stored data is newer than this version', error)` and throw `new NewerDataError(error)`, whatever
  the strategy did. Every other path is unchanged.
- `AppRoot.#load` rejection: `MigrationError` as today; else `NewerDataError` → `setState({ newerData: true })`;
  else as today.
- Service worker install:
  `cache.addAll(PRECACHE_FILES.map((file) => new Request(urlOf(file), { cache: 'reload' })))`.
  Activate and fetch are unchanged.
- Update server (`tools/e2e/update-server.ts`):
  - `resolveFile(buildDir, pathname)`: `'/'` → `index.html`. Otherwise it decodes the path, joins and `resolve`s it,
    and returns `null` unless the result is inside `buildDir` and is a regular file.
  - `GET`/`HEAD`: 200 with `Content-Type` from the extension (`.html` text/html; charset=utf-8, `.js`
    text/javascript, `.css` text/css, `.json`/`.webmanifest` application/json, `.svg` image/svg+xml, `.png`,
    `.jpg`/`.jpeg`, `.woff2`, else application/octet-stream) and `Cache-Control: public, max-age=31536000`. Else 404.
  - `POST /__e2e/deploy?build=n|n1` → sets that port's build, 204, `Cache-Control: no-store`. Any other build
    value → 400. Other methods → 405.
  - Entry: `node tools/e2e/serve-updates.ts --root dist-update --ports 4175,4176`. It listens on `localhost`
    only.
- Playwright `webServer[2]`:
  `TLH_E2E_APP_VERSION=1.0.0 npm run build -- --outDir dist-update/n --emptyOutDir && TLH_E2E_APP_VERSION=1.0.1 npm run build -- --outDir dist-update/n1 --emptyOutDir && node tools/e2e/serve-updates.ts --root dist-update --ports 4175,4176`.
  Set `url: 'http://localhost:4175'`, `reuseExistingServer: false`, `timeout: 120_000`. Do not set `env`, so
  `TLH_E2E_NO_CSP` stays unset.
- `e2e/update.spec.ts` (`test.use({ serviceWorkers: 'allow' })`, serial, origin by project: chromium 4175,
  webkit 4176). `beforeEach` deploys `n`.
  1. Launch N online with the paused clock, replay `[0x9e3779b9, 1, 2, 3]` and seating `[0, 0]` stubs. Wait for
     SW control. Set `window.__tlhLaunchMark` and count main-frame navigations.
  2. Start a cash game and play hand 1. Deploy `n1`. Call `registration.update()` in the page and wait (events
     only) until `registration.waiting.state === 'installed'`.
  3. Play 10 more hands (to `Hand #12`) the way `privacy.spec` does. Record every page request from the deploy
     on.
  4. Open the table's Settings overlay. It reads `Version 1.0.0`. Leave table.
  5. Close the page. Take the context offline. Open a new page at the origin (relaunch).
  6. Relaunch again (still offline).

### Error handling and configuration
- Version record read/write failure → no notice, one `console.error` (A-2). It never blocks or delays Home.
- `VersionError` at launch → `NewerDataScreen`, nothing written (App never mounts; `requestPersistenceOnce`'s
  read fails, so it never writes).
- `TLH_E2E_APP_VERSION`: empty or unset → `package.json` version. It is used only by the e2e build command.
- Update server: unknown path → 404. A path outside the build dir → 404, never read.

## 6. Behaviour specification

### SPEC-01: N+1 downloads in the background while N keeps running with no reload
- Verifies: AC#1, DoD#7, DoD#8
- Behaviour: Given build `1.0.0` controls the page with a cash session at Hand #1, When build `1.0.1` is deployed
  to the same origin and `registration.update()` runs, Then `registration.waiting` reaches `installed` with
  `scriptURL` `<origin>/sw.js`. The controller is still the original worker. `window.__tlhLaunchMark` is
  still set, and the main frame has navigated exactly once. The table header still reads
  `Cash · 6 players · $4/$8 · Hand #1`. Every request is same-origin. Holds in Chromium and WebKit.
- Verification: acceptance `e2e/update.spec.ts::a new version downloads in the background and waits while the session runs`

### SPEC-02: Ten more hands are played by version N without interruption
- Verifies: AC#2, DoD#8
- Behaviour: Given N+1 is waiting (SPEC-01), When the user plays 10 more hands, Then the header reaches
  `Hand #12` in order. The session record has `handsPlayed` ≥ 11 and 11 stored hand records. Every page request
  made since the deploy is answered `fromServiceWorker()` and its path is `/` or one of N's precache files
  (`readPrecacheList(dist-update/n/sw.js)`), never an N+1-only file. The launch mark survives and there is no
  further main-frame navigation. The table's Settings overlay shows `Version 1.0.0`.
- Verification: acceptance `e2e/update.spec.ts::a new version downloads in the background and waits while the session runs`

### SPEC-03: The next launch runs N+1 (offline) and Settings shows its version
- Verifies: AC#3, AC#8, DoD#7, DoD#12
- Behaviour: Given N+1 waited during the session, When every page is closed and the app is launched again with the
  network off, Then Home shows. Settings shows `Version 1.0.1`. The controller's cache is `tlh-precache-<N+1
  version>`, and N's cache is gone. Every request is answered by the service worker. Because the server sends
  `max-age=31536000` for every file, this also proves that the install fetched N+1's files past the HTTP cache. A
  mixed cache would load N's `index.html`, whose assets N+1 lacks, and fail offline. axe reports no serious or
  critical violations on Home with the notice.
- Verification: acceptance `e2e/update.spec.ts::the next launch runs the new version and says so once`

### SPEC-04: First launch of N+1 shows "Updated to version 1.0.1" once
- Verifies: AC#4, AC#5, DoD#7
- Behaviour: Given SPEC-03's first N+1 launch, When Home opens, Then
  `getByRole('status')` has exact text `Updated to version 1.0.1` and `meta['appVersion']` equals
  `{ version: '1.0.1' }`. The session's hand records from N are still stored (migrations ran first). When the app
  is closed and launched again on `1.0.1`, Home shows no `.home-update` and no status with that text.
- Verification: acceptance `e2e/update.spec.ts::the next launch runs the new version and says so once`

### SPEC-05: A fresh install shows no notice
- Verifies: AC#6
- Behaviour: Given a new browser context with no stored data and `n1` deployed, When the app launches, Then Home
  shows with no `.home-update`, and `meta['appVersion']` becomes `{ version: '1.0.1' }`.
- Verification: acceptance `e2e/update.spec.ts::a fresh install of the new version shows no update notice`

### SPEC-06: checkUpdate against real storage
- Verifies: AC#4, AC#5, AC#6
- Behaviour: Given `openHandStore(new IDBFactory())`. When `checkUpdate(store, '1.0.1')` runs on an empty
  database, Then it returns `null` and stores `{ version: '1.0.1' }`. When the store holds `{ version: '1.0.0' }`,
  Then it returns `'1.0.1'` and stores `{ version: '1.0.1' }`. A second call returns `null` and makes no write
  (put spy count 0). For a database migrated from v5 fixture data, the call runs after `ready()` and the v5
  records are intact.
- Verification: acceptance `tests/pwa/update-notice.acceptance.test.ts`

### SPEC-07: Home markup with and without the notice
- Verifies: AC#4, AC#6
- Behaviour: Given `HomeScreen` with `updatedTo="1.0.1"`, When rendered with `renderToString`, Then the markup
  contains exactly one `<p class="home-update" role="status">Updated to version 1.0.1</p>`, between `</header>`
  and `<div class="home-body">`, and the button count is unchanged. With `updatedTo` omitted or `null`, the markup
  equals today's (no `home-update`, no `role="status"`).
- Verification: acceptance `tests/ui/home-update.acceptance.test.tsx`

### SPEC-08: Notice helpers, invalid records and failures
- Verifies: AC#5, AC#6
- Behaviour: `parseAppVersionRecord` returns the string for `{ version: '1.0.0' }` and returns `null` for
  `undefined`, `null`, `[]`, `{}`, `{ version: '' }` and `{ version: 3 }`. `checkUpdate` with an invalid stored
  record writes `current` and returns `null`. When the read rejects, `checkUpdate` rejects with that error and
  makes no write. When the write rejects, it rejects. In both cases `launchUpdateNotice` resolves `null` and logs
  `console.error('App version could not be recorded', error)` once. `launchUpdateNotice()` returns the same
  promise on a second call. `updateNoticeText('2.3.4') === 'Updated to version 2.3.4'`.
- Verification: unit `tests/pwa/update-notice.test.ts`

### SPEC-09: A newer stored database shows the reload screen and writes nothing
- Verifies: AC#7
- Behaviour: Given a fake-indexeddb database at `DB_VERSION + 1` with records in every store, When `AppRoot`
  mounts with `launch` bound to `openHandStore(factory).ready()`, Then the newer-data screen shows its heading
  `A newer version of TLH Trainer is needed` (focused) and the two D-3 paragraphs exactly. No `TLH Trainer` Home heading renders. There are no controls (no button, link, input, select, textarea, form, dialog or focusable `tabindex`). `console.error` is
  called once with `'Stored data is newer than this version'` and an error named `VersionError`. The database's
  version and every store's contents are byte-identical before and after (`v8.serialize`). `launchReady` rejects
  with `NewerDataError` even when the strategy load also fails. A generic storage `Error` still resolves
  (the locked 13.6 test stays green).
- Verification: acceptance `tests/ui/newer-data.acceptance.test.tsx`

### SPEC-10: Newer-data screen in the browser
- Verifies: AC#7, DoD#7, DoD#8
- Behaviour: Given the app at 4173 has created its v6 database with a stored session and settings, When a page
  script upgrades it to version 7 (the app's connection closes on `versionchange`) and the page reloads, Then
  the newer-data screen shows the D-3 heading and paragraphs, with no `button` role with no Home heading and no `Main menu`. axe reports no serious or
  critical violations, and the screen fits 1280×720. After 2 s on the paused clock, a version-less snapshot of
  every store is identical to the one taken before the reload, and the database version is still 7. Every
  request is same-origin. Holds in Chromium and WebKit.
- Verification: acceptance `e2e/newer-data.spec.ts`

### SPEC-11: Newer-data screen offline
- Verifies: DoD#12, AC#7
- Behaviour: Given build N controls the page at the update server, When the database is bumped to version 7 and
  the app is relaunched offline, Then the newer-data screen shows, served entirely by the service worker.
- Verification: acceptance `e2e/update.spec.ts::offline, a newer stored database shows the reload screen`

### SPEC-12: Install bypasses the HTTP cache
- Verifies: AC#8
- Behaviour: Given the rendered worker in `node:vm`, When `install` is dispatched, Then `cache.addAll` is called
  once with one `Request` per listed file, in order. Each has `url` `<origin>/<file>` and `cache === 'reload'`.
  An `addAll` rejection still fails install. `skipWaiting` is never called. Activate and fetch tests are
  unchanged.
- Verification: unit `tests/pwa/service-worker.test.ts`

### SPEC-13: The update server serves only its build and switches on deploy
- Verifies: AC#8, DoD#1
- Behaviour: Given a temp root with `n/index.html`, `n/assets/a.js` and `n1/index.html`, When `GET /` runs on a
  port, Then it returns `n/index.html` with `text/html; charset=utf-8` and
  `Cache-Control: public, max-age=31536000`. After `POST /__e2e/deploy?build=n1`, which returns 204, `GET /`
  returns `n1`'s file on that port only, while the other port still serves `n`. `GET /../n1/index.html`,
  `/%2e%2e/secret` and `/missing.js` return 404. `?build=x` returns 400 and `PUT /` returns 405.
- Verification: unit `tests/e2e-tools/update-server.test.ts`

### SPEC-14: Locked specs that read `meta` stay green
- Verifies: DoD#1, DoD#2
- Behaviour: Given every launch now writes `meta['appVersion']`, When `e2e/last-config.spec.ts` and
  `e2e/reset-data.spec.ts` run, Then they pass with only the D-7 edits. No other locked test
  changes.
- Verification: command `npx playwright test e2e/last-config.spec.ts e2e/reset-data.spec.ts e2e/offline.spec.ts e2e/privacy.spec.ts e2e/migration-failure.spec.ts e2e/schema-migration.spec.ts`

### SPEC-15: Project checks
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9, DoD#10
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors. The golden-spot suite is
  inside `npm test`, and coverage thresholds hold. The headless-boundary lint passes: engine, bots, advice and
  stats are untouched. `npm run playtest -- --hands 10000` reports 0 invariant violations (no engine change; run
  as the standing check). DoD#9 is N/A: there is no strategy content. CI is green on `doit/TASK-13.8`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run playtest -- --hands 10000`

### SPEC-16: Documentation
- Verifies: DoD#11
- Behaviour: `docs/ui/offline.md` gains an "Updates" section covering: waiting worker, next-launch activation,
  `cache: 'reload'`, the `appVersion` record and notice, and how to run the e2e update server. It also drops the
  line saying the update experience is TASK-13.8. `docs/ui/splash.md` describes the newer-data screen. The story
  doc is published with `backlog doc create`.
- Verification: manual `review docs/ui/offline.md, docs/ui/splash.md and the published Backlog doc`

## 7. Edge cases
- Fresh install (no record): SPEC-05, SPEC-06.
- Same version relaunch: SPEC-04, SPEC-06.
- Invalid or garbage record: SPEC-08.
- Record read or write fails (blocked or timed-out open, quota): SPEC-08. No notice, no crash.
- StrictMode double mount and Return Home remount: memoised promise (A-4, SPEC-08 "same promise").
- Reset data during the launch: the record is cleared with everything else. The next launch is a fresh install
  (no notice). No SPEC item is needed beyond SPEC-14's reset-data run.
- Two tabs: a second tab opened while N runs is also served by N (active worker), so N+1 waits until both close.
  This is browser behaviour, covered by "no skipWaiting" (SPEC-12) and SPEC-01.
- Install fails (a file 404s mid-deploy): `addAll` rejects, the worker never waits, N keeps running (SPEC-12;
  TASK-13.4 behaviour).
- Relaunch race: the waiting worker is promoted when the last client unloads. The relaunch must not reload a page
  that ran N. If the builder needs a wait before opening the relaunch page, it must be event-based or `expect.poll`
  on observable state, never a fixed sleep.
- `VersionError` together with a strategy failure: SPEC-09 (newer-data wins).
- Path traversal on the test server: SPEC-13.

## 8. Security considerations
- Trust boundaries: the stored `meta` record (validated by `parseAppVersionRecord`; rendered as React text, so no
  injection). The update server is a test-only `localhost` process that rejects paths outside its build
  directory (SPEC-13). Its deploy endpoint exists only in that server, never in the app or the 4173/4174 servers.
- No `skipWaiting` and no forced reload: a half-played hand can never be swapped to new code.
- `cache: 'reload'` prevents a mixed-build cache (AC#8).
- `TLH_E2E_APP_VERSION` only changes the displayed and stored version string. It is never set in a shipped build.
- `VersionError` path: nothing written (SPEC-09/10). Error detail goes to the console only, like TASK-13.7 Q-2.
- No new dependencies, no new network requests beyond own files (DoD#8; asserted in SPEC-01/02/03/10). No
  randomness. No secrets.

## 9. Non-functional
- Home is not delayed: the version check starts after `launchReady` and runs off the render path. The notice
  appears after one IndexedDB read and write, typically under 50 ms.
- `e2e/update.spec.ts` should take ≤ 30 s per project on the paused clock (A-10). The builder records the
  measured time in the build log. The extra webServer adds about 1 s of builds.
- No new timers anywhere in `src/`.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npx playwright test e2e/update.spec.ts e2e/newer-data.spec.ts` (manual: `TLH_E2E_APP_VERSION=1.0.0 npm run build -- --outDir dist-update/n --emptyOutDir && TLH_E2E_APP_VERSION=1.0.1 npm run build -- --outDir dist-update/n1 --emptyOutDir && node tools/e2e/serve-updates.ts --root dist-update --ports 4175,4176`, open http://localhost:4175, then `curl -X POST 'http://localhost:4175/__e2e/deploy?build=n1'`)
- New tests (path → SPEC ids):
  - `e2e/update.spec.ts` → SPEC-01, 02, 03, 04, 05, 11
  - `e2e/newer-data.spec.ts` → SPEC-10
  - `tests/pwa/update-notice.acceptance.test.ts` → SPEC-06
  - `tests/ui/home-update.acceptance.test.tsx` → SPEC-07
  - `tests/ui/newer-data.acceptance.test.tsx` → SPEC-09
  - `tests/pwa/update-notice.test.ts` → SPEC-08
  - `tests/pwa/service-worker.test.ts` (edited) → SPEC-12
  - `tests/e2e-tools/update-server.test.ts` → SPEC-13
- Judge's end-to-end scenario: run the manual Run command. Open 4175, start a cash game and play a hand. Deploy
  `n1` with curl, then reload DevTools → Application → Service workers (N+1 "waiting to activate"). Play on: the
  hands continue and Settings says `Version 1.0.0`. Close the tab, reopen 4175: Home says
  `Updated to version 1.0.1` and Settings says `Version 1.0.1`. Reopen again: no notice.

## 11. Open questions
None. Q-1 to Q-6 were auto-accepted at their recommended options on 2026-12-01 (see `doit/TASK-13.8/qa.md`), and
are recorded in D-1 to D-4 and D-7.

## 12. Clarifications log
See `doit/TASK-13.8/qa.md`.
