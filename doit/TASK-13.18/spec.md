# Spec: TASK-13.18 — Serve the app and its offline/install files from the GitHub Pages base path

Status: READY (approved 2026-12-08)
Task: TASK-13.18 · Parent/epic: TASK-13 · Requirements: REQ-065.1 (offline), REQ-064.3 (deploy, via TASK-1.18) · Dream: limit-holdem-trainer

## 1. Summary
decision-12 publishes the app at https://gregswhiteaz.github.io/texaslimittrainer/. Vite already rewrites the
script, stylesheet, logo, advice-worker and service-worker URLs when it is given a base path. A dry-run build with
`--base /texaslimittrainer/` showed that only the install plugin still points at the site root: the manifest
`id`, `start_url`, `scope`, icon `src` and the two `<head>` links. This story makes the install plugin follow
Vite's resolved `base`, and adds one npm script, `npm run build:pages`, that TASK-1.18 can call from CI. It also
adds one e2e journey that serves that build under `/texaslimittrainer/`. The default build (`npm run build` /
`npm run preview` at http://localhost:4180/) stays byte-for-byte the same.

## 2. Scope
- In scope:
  - `tools/pwa/install-plugin.ts`: `appManifest(base)` and `installHeadTags(base)` take the base path (default
    `'/'`). The plugin reads `config.base` in `configResolved` and uses it for the manifest and head tags.
  - `package.json`: new script `"build:pages": "vite build --base /texaslimittrainer/"`.
  - `playwright.config.ts`: one more `webServer` entry. It builds the Pages build into `dist-pages/` and serves
    it under `/texaslimittrainer/` on port 4177 with the stock `vite preview --base`.
  - `e2e/support/offline.ts`: `relaunchOffline` gets an optional `path` argument (default `'/'`), so
    `e2e/offline.spec.ts` is unchanged.
  - A new e2e spec, `e2e/pages-base.spec.ts`, with one journey in both browsers and one Chromium-only
    installability check. Also a new unit test file, `tests/pwa/install-plugin.test.ts`.
  - `tests/pwa/app-icons.test.ts` (not locked): its fake resolved config gains `base: '/'`.
  - Ignore lists gain `dist-pages`: `.gitignore`, `.prettierignore` and `eslint.config.js`.
  - Docs: a `npm run build:pages` row in the README Commands table and a short "GitHub Pages build" section in
    `docs/ui/install.md`.
- Not doing:
  - No GitHub Actions deploy job, no Pages settings, no `.github/` change and no new CI job. That is TASK-1.18.
  - No change to the README "Install as an app" text that says the app is not published. TASK-1.18 changes it
    once the site is live (scope concern).
  - No change to `src/` (the code already uses `import.meta.env.BASE_URL`; see §3). No change to
    `src/pwa/service-worker.js` or `tools/pwa/precache-plugin.ts`.
  - No change to the CSP (`'self'` is origin-wide, so it already covers the sub-path).
  - No relative (`./`) base and no other base path. No `404.html` SPA fallback (the app has no URL routes).
  - No edits to the locked tests `e2e/install.spec.ts`, `e2e/offline.spec.ts`, `e2e/privacy.spec.ts`,
    `tests/pwa/install-build.acceptance.test.ts`, `tests/pwa/precache.acceptance.test.ts` or
    `tests/privacy/privacy-build.acceptance.test.ts`.
  - No build-spawning Vitest test for the Pages build. The e2e journey covers it, and a spawned build test
    would only add CI time (lean-CI rule).
- Scope budget: files=12, lines=330

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The Pages build is selected with Vite's stock `--base` CLI flag, wrapped in one npm script: `"build:pages": "vite build --base /texaslimittrainer/"`. TASK-1.18 runs `npm run build:pages` and uploads `dist/`. | yes | Smallest option: no env var, no `vite.config.ts` branch and no custom code. `vite preview --base` serves the same build for tests (dry-run: `/texaslimittrainer/` 200, `/texaslimittrainer/sw.js` 200, `/` 302, `/sw.js` 404). `npm run build:pages -- --outDir X` passes through like `npm run build`. | An env var read in `vite.config.ts` (e.g. `TLH_BASE`); a Vite `--mode pages` with `.env.pages`. |
| A-2 | Manifest and head URLs stay root-relative absolute paths with the base prefixed (`/texaslimittrainer/icons/icon-192.png`), not relative (`./icons/…`). | yes | AC#2 states the values as `/texaslimittrainer/`. The same format as today keeps the default build identical (AC#5). | Relative URLs resolved against the manifest URL. |
| A-3 | The e2e Pages server is a new `webServer` entry on port 4177 (`dist-pages/`, production CSP), not a sub-folder of an existing server's output. | yes | `vite preview` serves one folder per process. Copying the Pages build into `dist-csp/texaslimittrainer/` would put it in `dist/` (which `npm run preview` serves, AC#5), and the root service worker would then control it. The build takes a few seconds and runs in parallel with the other servers. | Extend `tools/e2e/serve-updates.ts` with a path prefix; nest under `dist-csp`. |
| A-4 | The sub-path journey runs with the production CSP and no paused clock or test harness, in both projects. Installability runs in Chromium only. | yes | It is what ships to Pages. It needs no inline script or blob worker, which are the only reasons for the CSP-free 4173 build (`playwright.config.ts:19-22`). `beforeinstallprompt` is Chromium-only (`e2e/install.spec.ts:62`). | Run the journey on a CSP-free Pages build. |
| A-5 | "Every screen still loads" offline (AC#3) is checked as: Home, Statistics, Settings and New game each open and show their heading, then Start game shows the table header `Cash · 6 players · $4/$8 · Hand #1`. Every offline request is answered by the service worker. | yes | The app has no URL routes. Every screen comes from the same precached bundle, and the full 20-hand offline session is already proven at `/` (`e2e/offline.spec.ts:120`). The sub-path adds only URL resolution, which the network assertions cover. One short journey keeps CI lean. | Repeat the 20-hand session under the sub-path. |

## 3. Current system
- **Install plugin** (the only root assumption). `tools/pwa/install-plugin.ts:13-30`: `appManifest()` hard-codes
  `id`, `start_url` and `scope` `'/'` and icon `src` `` `/${icon.file}` ``. `:33-41`: `INSTALL_HEAD_TAGS` links
  `/manifest.webmanifest` and `/icons/apple-touch-icon-180.png`. `:49-51`: `configResolved` reads only
  `config.root`. Vite does not rebase tags injected by `transformIndexHtml`. In the dry-run Pages build, `index.html`
  had `/texaslimittrainer/assets/index-*.js` but `href="/manifest.webmanifest"`.
- **Already base-aware (codebase answers):**
  - Service-worker registration: `src/pwa/register-service-worker.ts:14,21` registers `${BASE_URL}sw.js` with
    scope `BASE_URL`. The dry-run bundle contains `baseUrl:"/texaslimittrainer/"`.
  - Service-worker template: `src/pwa/service-worker.js:26` resolves every precache entry against
    `registration.scope` (`new URL(file, scope)`). `:61` answers navigations with `urlOf('index.html')`. Both
    work under any scope.
  - Precache list: `tools/pwa/precache-plugin.ts:12-18,75` holds paths relative to the resolved `outDir`, so it
    does not depend on the base.
  - CSP: `tools/privacy/csp-plugin.ts:4-5` is `'self'` only, which is origin-wide.
  - Assets: the logo is imported (`src/ui/home/HomeScreen.tsx:78`, `src/ui/splash/SplashScreen.tsx:25`), the
    advice worker uses `new URL('./advice.worker.ts', import.meta.url)` (`src/ui/advice/advice-client.ts:145`),
    and the only CSS `url()` is a `data:` URI (`src/ui/styles.css:507`). In the dry-run bundle all of these are
    under `/texaslimittrainer/`. `history.pushState`/`replaceState` pass no URL (`src/ui/App.tsx:384-385`).
    No other absolute `/…` fetch or link exists in `src/`.
  - `index.html:10` `/src/main.tsx` is rewritten by Vite.
- **Vite config:** `vite.config.ts:14-19` plugin order `react, csp, install, precache` (unchanged). `:21`
  `preview: { port: 4180, strictPort: true }`. No `base` is set, so the default is `/`.
- **E2E:** `playwright.config.ts:15` default `baseURL` 4173 with `serviceWorkers: 'block'`. Servers: 4173
  CSP-free `dist-e2e` (`:28-34`); 4174 CSP `dist-csp`, copied to `dist` (`:35-41`); 4175/4176 update server
  (`:44-50`). Ports 4177+ are free.
- **Locked tests this design must keep green unchanged:**
  - `tests/toolchain/e2e-build-folders.test.ts:15-33` (not locked, but must pass): exactly one `TLH_E2E_NO_CSP`
    server, every build step pinned with `--outDir` (or no CSP switch), and exactly one server copying to
    `dist`. The new entry builds with `--outDir dist-pages`, has no env and does not copy to `dist`, so it passes.
  - `tests/pwa/install-build.acceptance.test.ts:64-83,101-108,140-154` (locked, TASK-13.12) expects `'/'` values
    from the default build, which A-2 and D-2 keep.
  - `e2e/install.spec.ts:95,106,124` (locked) expects `/icons/…` and `/manifest.webmanifest` on 4174.
  - `e2e/offline.spec.ts:39-50` (locked) expects `${ORIGIN}/sw.js` on 4173. `relaunchOffline` defaults to `'/'`.
  - `tests/pwa/app-icons.test.ts:136,155` calls `configResolved({ root })` and compares against `appManifest()`.
    It is unlocked: add `base: '/'` to the fake config.
- **E2E helpers to reuse:**
  - `e2e/support/offline.ts:12-29` `waitForServiceWorkerControl`.
  - `e2e/support/offline.ts:32-41` `relaunchOffline` (extend with `path`).
  - `e2e/support/offline.ts:51-59` `recordNetwork`.
  - `e2e/support/hand-records.ts:304` `header`.
  - The `withFreshProfile` pattern in `e2e/install.spec.ts:34-57`. It is not exported and the file is locked, so
    the new spec copies its ~20 lines.
- **Ignore lists:** `.gitignore:2-5`, `.prettierignore:1-4`, `eslint.config.js:18-21` list the `dist-*` folders.
- **Lean CI:** `e2e/**` runs in every e2e shard. `tests/pwa/*.test.ts` (non-acceptance) runs in `test:unit`.
  `tools/`, `package.json` and `playwright.config.ts` are tooling paths (`tools/ci/tooling-changed.js:15-38`), and
  no `tests/toolchain` test is added.
- Tests: `npm test` (Vitest with coverage), `npm run e2e` (Playwright chromium and webkit), `npm run lint`,
  `npm run typecheck`, `npm run format`.

Existing code to reuse:
- `tools/pwa/app-icons.ts:21-26` `ICONS` → icon file names for the manifest and head tags (no new list).
- `tools/pwa/install-plugin.ts:8` `MANIFEST_PATH` → manifest file name.
- `e2e/support/offline.ts` `waitForServiceWorkerControl`, `relaunchOffline`, `recordNetwork` → SW control,
  offline relaunch and offline network log.
- `e2e/support/hand-records.ts:304` `header` → the table header locator.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Base selection with the stock `vite build --base /texaslimittrainer/` behind `npm run build:pages` (A-1). | Env var; Vite mode | The smallest option, and TASK-1.18 calls one script. | no | n/a (caller: "whichever is simplest") |
| D-2 | `appManifest(base = '/')` and `installHeadTags(base = '/')` prefix every URL with `base`. With the default they return exactly today's values. | Rebase in `generateBundle` by string replace | Pure functions are unit-testable, and the default keeps AC#5 byte-identical. | no | n/a |
| D-3 | The plugin takes `base` from `config.base` in `configResolved`, the same hook that already reads `root`. | Pass base as a plugin option from `vite.config.ts` | `config.base` is already normalised by Vite (leading and trailing `/`). There is no second source of truth. | no | n/a |
| D-4 | One new e2e server, 4177, serves `dist-pages` under `/texaslimittrainer/` with the production CSP (A-3, A-4). | Reuse 4174 with a nested folder | Keeps `dist` (AC#5) and the root service worker out of the sub-path proof. | no | n/a |

## 5. Design

### Files to create / modify
- `tools/pwa/install-plugin.ts` — base-aware manifest and head tags; read `config.base`.
- `package.json` — add the `build:pages` script.
- `playwright.config.ts` — add the 4177 `webServer` entry and update the header comments.
- `e2e/support/offline.ts` — `relaunchOffline(context, setup?, path = '/')`.
- `e2e/pages-base.spec.ts` — new acceptance spec (SPEC-01..SPEC-04).
- `tests/pwa/install-plugin.test.ts` — new unit tests (SPEC-05, SPEC-06).
- `tests/pwa/app-icons.test.ts` — fake config `{ root, base: '/' }`.
- `.gitignore` — `dist-pages/`.
- `.prettierignore` — `dist-pages`.
- `eslint.config.js` — `'dist-pages',` in `ignores`.
- `README.md` — Commands table row: `` `npm run build:pages` | Build the app for GitHub Pages (base path `/texaslimittrainer/`) into `dist/` ``.
- `docs/ui/install.md` — a "GitHub Pages build" section: `npm run build:pages`, the manifest values under the
  base, and how to preview it (`npm run preview -- --base /texaslimittrainer/`).

### Components, interfaces and data
- `tools/pwa/install-plugin.ts`:
  - `export function appManifest(base = '/')` returns the same object as today, with `id: base`,
    `start_url: base`, `scope: base` and each icon `src: `${base}${icon.file}``. Key order and every other field
    are unchanged.
  - `export function installHeadTags(base = '/'): HtmlTagDescriptor[]` returns three tags:
    - `link rel=manifest href=${base}manifest.webmanifest`
    - `link rel=apple-touch-icon href=${base}icons/apple-touch-icon-180.png` (taken from the `ICONS` entry with
      `purpose === 'apple'`, or the literal path as today)
    - `meta theme-color`
    It replaces the `INSTALL_HEAD_TAGS` constant (no other user, verified by grep).
  - `installPlugin()`: `configResolved(config)` sets `root = config.root; base = config.base`.
    `transformIndexHtml: () => installHeadTags(base)`. `generateBundle` emits
    `JSON.stringify(appManifest(base), null, 2) + '\n'`.
  - Precondition: `base` starts and ends with `/` (Vite guarantees this for `--base /x/` and for the default).
- `package.json` scripts: `"build:pages": "vite build --base /texaslimittrainer/"`.
- `playwright.config.ts` new `webServer` entry (no `env`):
  ```
  command: 'npm run build:pages -- --outDir dist-pages --emptyOutDir && npm run preview -- --outDir dist-pages --base /texaslimittrainer/ --port 4177 --strictPort',
  url: 'http://localhost:4177/texaslimittrainer/',
  reuseExistingServer: false,
  timeout: 120_000,
  ```
- `e2e/support/offline.ts`: `relaunchOffline(context, setup = noop, path = '/')` calls `page.goto(path)`.
  Existing callers are unchanged.

### Rules and algorithms
- Default build (`npm run build`): `config.base === '/'`, so the output is identical to before. The manifest is
  `{"id":"/","start_url":"/","scope":"/","icons":[{"src":"/icons/icon-192.png"…}]}` and the head links are
  `/manifest.webmanifest` and `/icons/apple-touch-icon-180.png`.
- Pages build (`npm run build:pages`): `config.base === '/texaslimittrainer/'`. Manifest `id`, `start_url` and
  `scope` are `/texaslimittrainer/`. Icons are `/texaslimittrainer/icons/icon-192.png`,
  `/texaslimittrainer/icons/icon-512.png` and `/texaslimittrainer/icons/icon-maskable-512.png`. The head links
  are `/texaslimittrainer/manifest.webmanifest` and `/texaslimittrainer/icons/apple-touch-icon-180.png`. The SW
  registers at `/texaslimittrainer/sw.js` with scope `/texaslimittrainer/`, and it precaches the same relative
  file list resolved against that scope.

### Error handling and configuration
- No new errors. A missing logo still throws naming `LOGO_PATH` (unchanged).
- Configuration is the `--base` flag only. The base path string `/texaslimittrainer/` appears in `package.json`,
  `playwright.config.ts`, the e2e spec and the docs.

## 6. Behaviour specification

### SPEC-01: Pages build loads every file from under the base path and never from the site root
- Verifies: AC#1
- Behaviour: Given the Pages build served by the 4177 server, with service workers allowed and every request of
  the browser context recorded (`context.on('request')`, which in Chromium also includes the service worker's
  precache fetches), When `http://localhost:4177/texaslimittrainer/` is opened and Home (`heading level 1
  'TLH Trainer'`) shows, the page is controlled by the service worker, and the manifest (from the
  `link[rel=manifest]` href), every manifest icon `src` and the apple-touch-icon href are fetched from the page,
  Then:
  - the controller `scriptURL` is `http://localhost:4177/texaslimittrainer/sw.js` in state `activated`;
  - the manifest link href is exactly `/texaslimittrainer/manifest.webmanifest` and the apple-touch-icon href
    is exactly `/texaslimittrainer/icons/apple-touch-icon-180.png`;
  - each of those fetches returns status 200;
  - every recorded request has origin `http://localhost:4177` and a pathname starting with `/texaslimittrainer/`.
    The recorded set is non-empty and includes the manifest, all four icons and an `/assets/*.js` file.
  - every recorded response has status < 400.
- Verification: acceptance `e2e/pages-base.spec.ts::the GitHub Pages build loads only from /texaslimittrainer/ and every screen opens offline after one visit`

### SPEC-02: Pages manifest is scoped to the base path
- Verifies: AC#2
- Behaviour: Given the same online visit, When the manifest fetched from the `link[rel=manifest]` href is read,
  Then `id`, `start_url` and `scope` all equal `/texaslimittrainer/`, `name` is `TLH Trainer`, and the icon
  `src` list equals `ICONS` minus the apple icon, each prefixed with `/texaslimittrainer/`:
  `['/texaslimittrainer/icons/icon-192.png', '/texaslimittrainer/icons/icon-512.png',
  '/texaslimittrainer/icons/icon-maskable-512.png']`.
- Verification: acceptance `e2e/pages-base.spec.ts::the GitHub Pages build loads only from /texaslimittrainer/ and every screen opens offline after one visit`

### SPEC-03: Pages build works offline after one visit
- Verifies: AC#3
- Behaviour: Given the online visit of SPEC-01 has closed its page with the worker activated, When the context
  goes offline and a new page opens `/texaslimittrainer/` (`relaunchOffline(context, recordNetwork setup,
  '/texaslimittrainer/')`), Then:
  - `navigator.onLine` is `false`;
  - Home shows;
  - Statistics (button `/^Statistics/`) shows heading `Statistics`, and `Back to Home` returns to Home;
  - Settings (button `/^Settings/`) shows heading `Settings`, and `Back to Home` returns to Home;
  - New game (button `/^New game/`) shows heading `New game`, and `Start game` shows the table header
    `Cash · 6 players · $4/$8 · Hand #1`;
  - the offline network log has no failed requests and at least one request;
  - every offline request has a pathname under `/texaslimittrainer/` and a response with
    `fromServiceWorker() === true`.
  This runs in both chromium and webkit.
- Verification: acceptance `e2e/pages-base.spec.ts::the GitHub Pages build loads only from /texaslimittrainer/ and every screen opens offline after one visit`

### SPEC-04: Chromium reports the Pages build installable as TLH Trainer with its icons
- Verifies: AC#4
- Behaviour: Given a fresh full-Chromium persistent profile (`chromium.launchPersistentContext(tmpDir,
  { channel: 'chromium' })`, the same pattern as `e2e/install.spec.ts:34-57`) with a `beforeinstallprompt` counter
  init script, When it opens `http://localhost:4177/texaslimittrainer/`, Then:
  - the counter reaches ≥ 1 within 10 s;
  - no console message matching `/manifest/i` and `/Content Security Policy|Refused to/i` is logged;
  - the manifest at the link href has `name` and `short_name` `TLH Trainer`;
  - each of its three icons loads as an image (`Image.decode()`) with `naturalWidth` × `naturalHeight` equal to
    its `sizes` (192×192, 512×512, 512×512).
  The test is skipped in webkit with the reason `beforeinstallprompt is Chromium-only`.
- Verification: acceptance `e2e/pages-base.spec.ts::Chromium reports the GitHub Pages build installable as TLH Trainer with its icons`

### SPEC-05: install plugin follows the resolved base
- Verifies: AC#1, AC#2
- Behaviour: Given a base path, When the install plugin's pure functions and hooks run, Then every install URL carries that base:
  - Given `appManifest('/texaslimittrainer/')`, Then `id`, `start_url` and `scope` are `/texaslimittrainer/`
    and the icon `src`s are the three `/texaslimittrainer/icons/…` paths of SPEC-02.
  - Given `installHeadTags('/texaslimittrainer/')`, Then the hrefs are
    `/texaslimittrainer/manifest.webmanifest` and `/texaslimittrainer/icons/apple-touch-icon-180.png`, and the
    theme-color meta is unchanged.
  - Given `installPlugin()` after `configResolved({ root: REPO_ROOT, base: '/texaslimittrainer/' })`, When
    `transformIndexHtml` and `generateBundle` run (fake `emitFile`, as in `tests/pwa/app-icons.test.ts:130-138`),
    Then the returned tags equal `installHeadTags('/texaslimittrainer/')` and the emitted
    `manifest.webmanifest` parses to `appManifest('/texaslimittrainer/')`.
- Verification: unit `tests/pwa/install-plugin.test.ts::the install plugin prefixes the manifest and head links with the resolved base`

### SPEC-06: default build keeps the root install files exactly as before
- Verifies: AC#5
- Behaviour: Given the default base `/`, When the install plugin runs, Then its output is exactly the TASK-13.12 output:
  - Given no argument, `appManifest()` deep-equals the literal TASK-13.12 manifest, with `id`, `start_url` and
    `scope` `'/'` and icons `/icons/icon-192.png`, `/icons/icon-512.png` and `/icons/icon-maskable-512.png`
    with their sizes and purposes.
  - `installHeadTags()` gives hrefs `/manifest.webmanifest` and `/icons/apple-touch-icon-180.png`.
  - The plugin with `base: '/'` emits that manifest.
- Verification: unit `tests/pwa/install-plugin.test.ts::without a base the manifest and head links stay at /`

### SPEC-07: default build still loads, works offline and installs at /
- Verifies: AC#5
- Behaviour: Given the default `npm run build` (no `--base`), When the existing locked checks run, Then they
  pass unchanged:
  - the built manifest has `id`, `start_url` and `scope` `/` and root icon paths
    (`tests/pwa/install-build.acceptance.test.ts`);
  - the `/` head links and `beforeinstallprompt` checks on 4174 pass (`e2e/install.spec.ts`);
  - the offline relaunch at `/` with `${ORIGIN}/sw.js` passes (`e2e/offline.spec.ts`).
- Verification: acceptance `tests/pwa/install-build.acceptance.test.ts::the built manifest names TLH Trainer, scopes the app to / and lists 192 and 512 px icons`

### SPEC-08: npm run preview at localhost:4180 serves the root-scoped build
- Verifies: AC#5
- Behaviour: Given `npm run build` and then `npm run preview` (port 4180 from `vite.config.ts:21`), When
  `http://localhost:4180/` and `http://localhost:4180/manifest.webmanifest` are requested, Then both return 200
  and the manifest's `scope` is `/`.
- Verification: command `npm run build && (npm run preview > /dev/null 2>&1 &) && sleep 3 && curl -sf http://localhost:4180/ > /dev/null && curl -sf http://localhost:4180/manifest.webmanifest | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const m=JSON.parse(s);process.exit(m.scope==='/'&&m.start_url==='/'&&m.id==='/'?0:1)})"; status=$?; pkill -f 'vite preview' ; exit $status`

## 7. Edge cases
- Request to the site root from the Pages build: this is the AC#1 failure mode. SPEC-01 fails on any recorded
  pathname outside `/texaslimittrainer/`. The preview server answers `/` with 302, and that request would be
  recorded.
- `/texaslimittrainer` without a trailing slash: GitHub Pages redirects it to the slash form, while `vite preview`
  answers 404. This is hosting behaviour and outside this build (TASK-1.18 smoke-checks the live URL). N/A here.
- First offline launch before the worker activated: already covered at `/` by
  `e2e/offline.spec.ts::without the service worker the offline relaunch fails`. The sub-path adds no new
  behaviour. N/A.
- Root service worker and Pages worker in one browser: they are on different origins in practice (localhost vs
  github.io) and in different ports and contexts in e2e. N/A.
- Base without a leading or trailing slash: Vite normalises `--base` values. The script fixes the value. N/A.
- Precache install fails on one file: unchanged behaviour (`docs/ui/offline.md`). N/A.

## 8. Security considerations
- Trust boundaries: none new. Build-time constants only, and no user input.
- CSP unchanged: `'self'` covers `/texaslimittrainer/…` on the same origin. SPEC-04 asserts there are no CSP
  console errors.
- No new dependencies, secrets, randomness or logging.
- Service-worker scope is limited to `/texaslimittrainer/`, so on the shared `gregswhiteaz.github.io` origin it
  never controls other sites' paths (SPEC-01 checks the scope through `scriptURL` and registration).

## 9. Non-functional
- CI time: one extra e2e server build, run in parallel with the existing three servers. It adds about one
  `vite build` (a few seconds) per e2e shard. One journey test per project plus one Chromium-only install check,
  each with a target under 30 s (`test.setTimeout(60_000)` cap, as in `e2e/install.spec.ts:63`). No new CI job,
  no slow-group entry and no `tests/toolchain` spawn test.
- Default build output: byte-identical `manifest.webmanifest` and `index.html` head tags (SPEC-06, SPEC-07).

## 10. Test plan
- Test command: `npm test && npm run e2e`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build:pages -- --outDir dist-pages --emptyOutDir && npm run preview -- --outDir dist-pages --base /texaslimittrainer/ --port 4178` then open http://localhost:4178/texaslimittrainer/ in Chrome (not 4180: a root service worker installed from http://localhost:4180 would intercept that origin's sub-path navigations)
- New tests:
  - `e2e/pages-base.spec.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04
  - `tests/pwa/install-plugin.test.ts` → SPEC-05, SPEC-06
  - Existing locked tests → SPEC-07
  - Command → SPEC-08
- End-to-end scenario for the Judge:
  1. Run the Run command and open http://localhost:4178/texaslimittrainer/ in Chrome.
  2. In DevTools → Network, confirm every request is under `/texaslimittrainer/`.
  3. In Application → Manifest, confirm "TLH Trainer", the icons, scope `/texaslimittrainer/` and no errors, and
     that the install icon shows.
  4. In Application → Service workers, confirm scope `/texaslimittrainer/`.
  5. Tick Offline and reload: Home, Statistics, Settings and a new game still open.
  6. Then run `npm run build && npm run preview`, open http://localhost:4180/ and confirm the manifest scope is
     `/` and the app installs and works offline as before.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-13.18/qa.md`.
