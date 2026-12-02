# Spec: TASK-13.5 — Keep all my data on this device with no third-party requests

Status: READY (approved 2026-12-01)
Task: TASK-13.5 · Parent/epic: TASK-13 · Requirements: REQ-058.1, REQ-058.2, REQ-058.3 · Dream: limit-holdem-trainer

## 1. Summary
The production build's `index.html` gets a Content-Security-Policy meta tag that limits scripts, styles, connections and workers to the app's own origin. An in-repo Vite build plugin injects it, so the dev server (which needs inline scripts and `<style>` elements for HMR) keeps working. Automated checks prove the privacy promise. A 30-hand Playwright session against the real production build requests only the app's own files and causes no CSP violation in Chromium or WebKit. An injected cross-origin script and fetch are blocked and reported. The bundle and `package.json` carry no tracking library and no third-party runtime URL. No form field and no stored record asks for or holds a name, email, account, location or contact detail. No file under `src/` changes.

## 2. Scope
- In scope:
  - `tools/privacy/csp-plugin.ts`: the policy string, `injectCsp(html)` and the build-only Vite plugin `cspPlugin({ enabled })`.
  - `tools/privacy/personal-data.ts`: the shared personal-data word matcher and a JSON key walker, used by the static scan and the e2e scan.
  - `vite.config.ts`: register the plugin. It is disabled only when `TLH_E2E_NO_CSP=1` (Q-1).
  - `playwright.config.ts`: two preview servers (Q-1). Port 4173 serves the CSP-free e2e build for the existing suite, as today. Port 4174 serves the real production build from `dist-csp/` for the privacy spec.
  - Ignore entries for `dist-csp/` in `.gitignore`, `.prettierignore` and `eslint.config.js`.
  - Tests: `e2e/privacy.spec.ts` (AC1, AC3 runtime, AC5, AC6), `tests/privacy/privacy-build.acceptance.test.ts` (AC2, AC4), `tests/privacy/personal-data.acceptance.test.ts` (AC3 static), `tests/privacy/privacy-helpers.test.ts` (unit).
  - `docs/ui/privacy.md`.
- Not doing:
  - Any change under `src/` (UI, storage, engine, bots, advice, stats, table, pwa) or to the source `index.html`. The CSP lives only in the built `index.html` (D-1).
  - Any edit to a locked test (Q-2, Q-3, Q-4: none is needed under Q-1 option A).
  - HTTP-header CSP, `frame-ancestors`, `report-uri`/`report-to` endpoints. Meta CSP ignores the first and third. Sending reports anywhere would itself break REQ-058.1 (A-2).
  - Subresource Integrity, Trusted Types, COOP/COEP.
  - Manifest, icons and install (TASK-13.12). `default-src 'self'` already covers a future same-origin `manifest-src`.
  - A scan of transitive dependencies in `package-lock.json`. AC2 names `package.json` and the built bundle, and the bundle scan already catches anything that ships.
  - GitHub Pages or any deploy (decision-10).
  - New Table timers. New dependencies.
- Scope budget: files=12, lines=950

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The policy is exactly `default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'`. | yes | AC4 fixes the four named directives at `'self'`. `img-src data:` is required: `src/ui/styles.css:500` uses a `data:image/svg+xml` select arrow, and `default-src 'self'` alone would block it. `object-src 'none'`, `base-uri` and `form-action` are standard hardening with no effect on the app. Dry run: a build with this policy ran from launch to `Hand #1` in Chromium and WebKit with zero `securitypolicyviolation` events. | Only the four AC directives (no default-src, so fonts, frames and media stay open). |
| A-2 | "A CSP violation is reported" means the browser fires a `securitypolicyviolation` event on the document (and logs a console message). There is no reporting endpoint. | yes | A meta CSP cannot use `report-uri`. Any endpoint is a network request, which REQ-058.1 forbids. The event is observable in both browsers (probe: Chromium and WebKit fired `script-src-elem` and `connect-src` events). | A local reporting endpoint in tests only. |
| A-3 | "An app file" is the path `/`, `/sw.js` or `/<f>` for every `f` in `listOutputFiles(dist-csp)` (`tools/pwa/precache-plugin.ts:12-19`), at origin `http://localhost:4174`. | yes | The build output is by definition the app's files. `listOutputFiles` already exists and excludes `sw.js`, so `sw.js` is added explicitly. | A hand-written list of paths (goes stale). |
| A-4 | "Every stored record type" is covered two ways. (1) A static type-checker walk over the stored root types `HandRecord` (`src/table/hand-record.ts:75`), `SessionRecord` (`src/table/session-record.ts:57`), `SessionReport` (`src/table/session-report.ts:37`), `Settings` (`src/table/settings.ts:8`), `LastConfig` (`src/table/last-config.ts:16`) and `TrendSummaryChunk` (`src/stats/trend-summary.ts:16`). (2) A runtime walk, after the full e2e session, over every key of every value in every IndexedDB store (`readAllStores`, `e2e/support/hand-records.ts:163`), plus `localStorage`, `sessionStorage`, `document.cookie` and Cache Storage names. | yes | The meta records `{ granted }` and `{ collapsed }` (`src/storage/hand-store.ts:619,646`) are inline object literals with no named type. The runtime walk covers them and anything the static list misses. | Static only (misses untyped literals); runtime only (not a "scan of the app source"). |
| A-5 | The personal-data words are `name, email, mail, account, login, username, address, location, city, country, postcode, zip, phone, tel, mobile, contact, latitude, longitude, geo`. They are matched against whole words after splitting camelCase, kebab-case and other non-letters (`botName` → `bot`, `name`). | yes | These cover the AC's five categories and their common field names. Whole-word matching avoids false hits such as `scrollbar` and `stopTracking`, which are in today's bundle. | Substring matching (false positives). |
| A-6 | Allowed name-like stored paths, each a value the app generates and never the user's: `HandRecord.seats[].name` and `SessionRecord.seats[].name` (the seat display name, `'You'` for the user, `src/table/session.ts:188`, or a generated bot name, `src/table/session.ts:80`), and `SessionRecord.nextBotName` (a number: position in the bot-name pool, `src/table/session-record.ts:76-77`). The test fails if any allowed path is no longer found (no stale allowlist). If the builder's dry run finds another app-generated name-like path, the builder adds it with a `file:line` reason and records it in the notes. | yes | Bot names are game content, not personal data. The e2e scan also checks that every stored user seat's `name` is exactly `'You'`. | Rename fields (out of scope, touches locked parsers). |
| A-7 | The full session uses the pinned replay words `[0x9e3779b9, 1, 2, 3]` and seating `[0, 0]`. Hand 1 is played by check/call with the hint at every decision. Hands 2–30 open the hint at the user's first decision, then fold (or check when Fold is absent). This is the same pattern as `e2e/offline.spec.ts:83-102,148-168`. After the Session Report the test opens Home, Statistics and Settings, so the CSP check (AC6) also covers those screens. | yes | Deterministic. Reuses proven helpers. Folding cannot bust the user. The extra screens cost under 1 s. | Only the AC's literal path (leaves Statistics and Settings unchecked under CSP, because every other spec runs CSP-free under Q-1). |
| A-8 | The probe's foreign origin is `http://third-party.invalid`. `page.route('http://third-party.invalid/**')` fulfils `probe.js` (sets `window.__tlhProbeRan = true`) and `probe.json` (with `access-control-allow-origin: *`) and counts hits. So if the CSP failed, the probe would observably succeed with no real network. | yes | `.invalid` never resolves (RFC 2606). The negative control (SPEC-07) proves the probe succeeds without a CSP. | `127.0.0.1:4173` (a real server, but its SPA fallback answers HTML). |
| A-9 | The privacy e2e runs in the normal e2e suite (every push, both browsers), not the slow group. | yes | Comparable: TASK-13.4's 20-hand offline session with hints and reviews runs on the paused clock (TASK-13.4 A-7, expected under 30 s). 30 hands should stay under 30 s. The builder measures it and records the time. It is the wiring check for AC1 and AC6, so it stays in the normal suite even if slower. | Opt-in slow group. |
| A-10 | The privacy vitest files are `*.acceptance.test.ts` under `tests/privacy/`, so they run in `test:sweeps` on every push. `tests/toolchain/` runs only when tooling files change (`tools/ci/tooling-changed.js:15-39`). | yes | The same placement TASK-13.4 chose for `tests/pwa/precache.acceptance.test.ts`. | `tests/toolchain/`. |
| A-11 | URLs allowed in the bundle: host `www.w3.org` (XML, SVG, MathML and XLink namespace identifiers, never fetched) and `react.dev` only as the prefix `https://react.dev/errors/` (React's error-decoder link inside thrown error text, never fetched). The dry run found exactly these two hosts in the current build. | yes | AC2 says "loaded at runtime". Namespace strings and error-message links are not loads. Every other host fails. | Strip all URLs (impossible without patching React). |

## 3. Current system
- Vite 8 + React 19 + TypeScript 6. `vite.config.ts:7-12` registers `react()` and `precachePlugin()` (build-only, `tools/pwa/precache-plugin.ts:66-84`). The source `index.html:1-12` has no CSP. The built `dist/index.html` gets `<script type="module" crossorigin src="/assets/index-*.js">` and `<link rel="stylesheet" crossorigin href="/assets/index-*.css">` appended to `<head>`. There are no inline scripts or styles (dry-run build, 2026-12-01).
- The production bundle uses no inline `<style>`: React applies `style` props through the CSSOM, which `style-src 'self'` does not block. The only `data:` URL is the CSS select arrow (`src/ui/styles.css:500`). The only runtime network APIs are `new Worker(new URL('./advice.worker.ts', import.meta.url), { type: 'module' })` (`src/ui/advice/advice-client.ts:145`, same-origin file), the service worker `/sw.js` registered in production (`src/main.tsx:24-25`, `src/pwa/register-service-worker.ts`), and the service worker's own `fetch` (`src/pwa/service-worker.js:57`). No `sendBeacon`, `WebSocket`, `EventSource` or `XMLHttpRequest` in `src/` or the bundle. Hosts in the bundle: `www.w3.org` and `react.dev` only.
- The dev server needs what the CSP forbids. `@vitejs/plugin-react` injects an inline module preamble script (`node_modules/@vitejs/plugin-react/dist/index.js:145`), and Vite's HMR client injects CSS as `<style>` elements (`node_modules/vite/dist/client/client.mjs:1276-1280`). This is why D-1 applies the CSP to builds only.
- Playwright 1.65.1, projects `chromium` and `webkit` (`playwright.config.ts:13-16`). The single web server today is `npm run build && npm run preview -- --port 4173 --strictPort` with `baseURL` 4173 (`playwright.config.ts:12,17-22`). Service workers are blocked by default (`playwright.config.ts:11-12`).
- Probe results (Playwright 1.65.1, this machine, built app with the A-1 meta CSP):
  - Chromium and WebKit: the app reached `Hand #1` with zero violations. An injected `<script src=http://third-party.invalid/x.js>` and `fetch('http://third-party.invalid/y')` were blocked. Events fired: `script-src-elem` and `connect-src`. Fetch rejected with `TypeError`.
  - `page.addStyleTag({ content })` fails under the CSP in both browsers. A `blob:` Web Worker fails in both browsers.
  - With `bypassCSP: true`: Chromium allows both. **WebKit still blocks `blob:` workers** (`blobWorker error`), but allows `addStyleTag`. Without a CSP, both work in both browsers.
  - `page.addInitScript` still runs under the CSP (the probe's violation recorder was an init script).
- Locked-test sweep (`locked_tests` in `doit/*/state.json`) for anything that a meta CSP in the served build would break:
  - **Blob Web Workers on the app page.** These break in both browsers, and WebKit even with `bypassCSP`. The unlocked helpers `axeWithPausedClock` (`e2e/support/paused-clock.ts:207-246`) and `delayWorkerReplies` (`e2e/support/paused-clock.ts:163-196`) are used by about 65 locked specs. The locked id `e2e/support/paused-clock.ts:counter-leaks-on-axe-timer-worker` belongs to TASK-1.59. Spec-local blob workers: `e2e/splash.spec.ts:28-46` (TASK-2.12), `e2e/paused-clock-helper.spec.ts:38-41` (TASK-1.59), `e2e/paused-clock-counter.spec.ts:34-37` (no locked owner recorded), `e2e/lineup-choice.spec.ts:30` (TASK-2.5), `e2e/randomise-lineup.spec.ts:43` (TASK-2.9) and `e2e/resume.spec.ts` (TASK-2.6, the original of `useWorkerTimers`). → Q-2.
  - **Inline `<style>` via `page.addStyleTag({ content })` after `goto('/')`:** `e2e/seat-chips.spec.ts` (TASK-4.5), `e2e/report-time.spec.ts` (TASK-10.11), `e2e/session-clock.spec.ts` (TASK-4.9), `e2e/deck-colours.spec.ts` (TASK-12.7), `e2e/banter.spec.ts` (TASK-4.2), `e2e/settings-overlay.spec.ts` (TASK-1.59, TASK-12.3), `e2e/auto-open-review.spec.ts` (TASK-12.6), `e2e/sit-and-go-level-header.spec.ts` (TASK-5.5), `e2e/default-speed.spec.ts` (TASK-12.5), `e2e/statistics-g2-verdict.spec.ts` (TASK-11.11), `e2e/storage-warning.spec.ts` (TASK-12.9) and `e2e/migration-failure.spec.ts` (TASK-13.7). → Q-3.
  - **Inline script via `page.addScriptTag({ content })` after `goto('/')`:** `e2e/replay-seed.spec.ts:60-61` (TASK-1.3). → Q-4.
  - **Unaffected (codebase):**
    - `tests/toolchain/build.test.ts` (TASK-1.1): it asserts `<title>TLH Trainer</title>` and `src="/(assets/…js)"`. The meta tag has neither (dry-run output kept both).
    - `tests/pwa/precache.acceptance.test.ts` (TASK-13.4): list equals output, and index.html is still one file.
    - `e2e/play-money.spec.ts:207-218` (payment URL scan of `dist/**`): the meta carries no URL.
    - `e2e/error-recovery.spec.ts:185-190` (`__tlhFault` scan) and `e2e/splash.spec.ts:13` (`dist/assets`): `dist/` is still built by the 4173 server.
    - Harness pages: route-fulfilled HTML without CSP (`e2e/support/table-harness-bundle.ts:20-21,216-220`). `setContent` on `about:blank`: `e2e/support/card-gallery-bundle.ts:30-31`, `e2e/keyboard-helper.spec.ts:31`, `e2e/axe-helper.spec.ts:11`.
    - `addInitScript` stubs: not subject to CSP (probe).
    - `tests/ci/ci-shards.acceptance.test.ts:161-166`: it counts `{ name: '…', use:` projects, and that count stays 2.
    - `e2e/offline.spec.ts` (TASK-13.4): it runs on 4173.
- CI: `npm run e2e -- --project=… --shard=…/2` (`.github/workflows/ci.yml:80`). It uses `playwright.config.ts`, so both servers start in every shard. Each build takes about 0.3 s.
- Existing code to reuse:
  - `tools/pwa/precache-plugin.ts:12-19` → `listOutputFiles(outDir)` for the app-file set (A-3).
  - `tests/pwa/precache.acceptance.test.ts:17-26` and `tests/toolchain/build.test.ts:9-35` → build into a temp `--outDir` with `spawnSync('npm', ['run','build','--','--outDir',outDir,'--emptyOutDir'])`, `REPO_ROOT` and `TOOLCHAIN_TIMEOUT_MS` (`tests/support/sandbox.ts:16,34`).
  - `e2e/play-money.spec.ts:207-218` and `e2e/support/play-money.ts:139` → the shape of a `dist` + `package.json` scan.
  - `e2e/offline.spec.ts:52-102,134-170` → `readyHint`, `foldOrCheck`, `playHand` and the multi-hand loop with `Deal next hand`. Copy them into the new spec, because `offline.spec.ts` is locked and exports nothing.
  - `e2e/support/offline.ts:43-61` → `recordNetwork`. Note that the full-session test needs context-level requests, so it attaches `context.on('request')` itself.
  - `e2e/support/paused-clock.ts:70-80,94-121` → `installPausedClock`, `runUntil`. Do **not** call `axeWithPausedClock` or `delayWorkerReplies` in the privacy spec, because their blob workers are CSP violations by design.
  - `e2e/support/hand-records.ts:163,257-270` → `readAllStores`, `storedReports`, `storedSessions`, `header`, `handOver`.
  - `e2e/support/table-locators.ts:6,…` → `enabledActions`, `checkOrCall`, `clickAction`. `e2e/support/table-harness-bundle.ts:102,135` → `stubReplayWords`, `stubSeatingWords`.
  - The existing `typescript` devDependency → the compiler API for the static scans (no new dependency).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The CSP is injected into the **built** `index.html` only, by `cspPlugin` (`apply: 'build'`, `transformIndexHtml`). The source `index.html` and the dev server stay CSP-free. | Literal meta in source `index.html` (dev HMR breaks: inline preamble `plugin-react/dist/index.js:145` and `<style>` injection `vite/dist/client/client.mjs:1280` are both blocked); a literal meta plus a dev-only plugin that strips it (more code, same result); a dev CSP with `'unsafe-inline'` (two policies to maintain). | The task asks for "a meta tag in index.html", and AC4 reads "the built index.html". Users only ever run the build (decision-10). Dev keeps working with no change. | no | n/a |
| D-2 | `injectCsp(html)` replaces the single literal `<meta charset="UTF-8" />` with itself followed by `\n    <meta http-equiv="Content-Security-Policy" content="<policy>" />`. The policy uses single quotes inside a double-quoted attribute, with no HTML entities. It throws `Error('index.html must contain exactly one <meta charset="UTF-8" /> to anchor the Content-Security-Policy')` when the anchor count is not 1. | Vite tag descriptors with `injectTo: 'head-prepend'` (dry run: placed before `<meta charset>` and escaped `'` as `&#39;`). | Keeps `charset` first and the markup literal and readable, and the meta precedes every `<script>` and `<link>` Vite adds. It fails loudly rather than shipping without a CSP. | no | n/a |
| D-3 | The e2e suite runs on two preview servers (Q-1 option A). Port 4173 serves `TLH_E2E_NO_CSP=1 npm run build` → `dist/` for every existing spec, unchanged. Port 4174 serves `npm run build -- --outDir dist-csp --emptyOutDir` → `dist-csp/` (the real production build, CSP on), used only by `e2e/privacy.spec.ts` via `test.use({ baseURL: 'http://localhost:4174' })`. | See Q-1. | WebKit blocks `blob:` workers even with `bypassCSP` (probe), and about 65 locked specs depend on them. | yes | Approved by user (Q-1; auto-accepted 2026-12-01) |
| D-5 | Plugin order: the CSP is injected in `transformIndexHtml`, which runs while Vite renders `index.html` (before the bundle is written). `precachePlugin` lists and hashes files from disk in `closeBundle` (`tools/pwa/precache-plugin.ts:66-84`), which runs after the write. So the hash in `sw.js` covers the CSP `index.html`, and the cached `index.html` is the CSP one. `cspPlugin()` is listed before `precachePlugin()` in `vite.config.ts`. It must never move to `closeBundle` or edit `index.html` after the write. SPEC-13 checks this. | Post-write rewrite of `dist/index.html` (would race the precache hash). | The service worker serves `index.html` from the cache on every launch after the first, so a CSP-free cached copy would silently drop the policy. | no | n/a (Spec Detective, qa.md) |
| D-4 | No new dependency. The static scans use the `typescript` compiler API (already a devDependency). | `ts-morph`, `@babel/parser`. | Nothing new to audit under REQ-058. | no | n/a |

## 5. Design

### Files to create / modify
- `tools/privacy/csp-plugin.ts` — new. `CONTENT_SECURITY_POLICY` (the A-1 string), `injectCsp(html: string): string` (D-2), `cspPlugin({ enabled }: { enabled: boolean }): Plugin`. The plugin has `name: 'tlh-csp'`, `apply: 'build'`, and `transformIndexHtml(html) { return enabled ? injectCsp(html) : html; }`.
- `tools/privacy/personal-data.ts` — new. `PERSONAL_DATA_WORDS` (A-5), `words(text): string[]` (split camelCase/kebab/non-letters, lower-case), `isPersonalDataText(text): boolean`, and `personalDataKeys(value: unknown, path = ''): string[]`. The last one walks a JSON-like value and returns sorted paths (`seats[].name` style, array indices collapsed to `[]`) of every object key whose words hit the list.
- `vite.config.ts` — modify (about 3 lines). Add `cspPlugin({ enabled: process.env.TLH_E2E_NO_CSP !== '1' })` to `plugins` before `precachePlugin()` (D-5), with a comment that the switch exists only for the e2e server (D-3).
- `playwright.config.ts` — modify (about 20 lines). `webServer` becomes an array:
  - (1) `{ command: 'npm run build && npm run preview -- --port 4173 --strictPort', env: { TLH_E2E_NO_CSP: '1' }, url: 'http://localhost:4173', reuseExistingServer: false, timeout: 120_000 }`
  - (2) `{ command: 'npm run build -- --outDir dist-csp --emptyOutDir && npm run preview -- --outDir dist-csp --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false, timeout: 120_000 }`

  Add a comment explaining why (blob workers and inline test styles in locked specs, D-3). `use.baseURL` stays 4173. The projects block is unchanged.
- `.gitignore`, `.prettierignore`, `eslint.config.js` — modify. Add `dist-csp/` / `dist-csp` next to the `dist` entries.
- `e2e/privacy.spec.ts` — new (acceptance; SPEC-05, SPEC-06, SPEC-07).
- `tests/privacy/privacy-build.acceptance.test.ts` — new (acceptance; SPEC-01, SPEC-02, SPEC-13).
- `tests/privacy/personal-data.acceptance.test.ts` — new (acceptance; SPEC-03, SPEC-04).
- `tests/privacy/privacy-helpers.test.ts` — new (unit; SPEC-08, SPEC-09).
- `docs/ui/privacy.md` — new. Covers what the app never sends, the policy and why each directive is there, why it is build-only, the two e2e servers and `TLH_E2E_NO_CSP` (tests only, never for a shipped build), and how to check the CSP in DevTools.

### Literal markup (dry-run target)
Built `index.html` head, first lines:
```
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
```
The builder runs `npm run build` and confirms this markup, and confirms that `vite preview` + Chromium reach Home with zero violations before writing the tests.

### Data flow / interfaces
- CSP parse (tests): match `/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/g` (exactly one match). Decode `&#39;`, `&apos;`, `&quot;` and `&amp;`. Split on `;`, trim, and split each directive on whitespace into `{ name: sources[] }`.
- Violation recorder (init script on the 4174 page): `window.__tlhCspViolations = []`, and `document.addEventListener('securitypolicyviolation', e => push({ directive: e.effectiveDirective, blockedURI: e.blockedURI, sourceFile: e.sourceFile }))`. Also `page.on('console')` collects texts matching `/Content Security Policy|Refused to/i`.
- Static stored-type walk: `ts.createProgram(rootFiles, options from tsconfig.json via ts.parseJsonConfigFileContent)`. For each root type: `checker.getDeclaredTypeOfSymbol(exported symbol)`. Walk unions (skip `null`/`undefined`), arrays and tuples (`checker.getTypeArguments`, path suffix `[]`), index signatures (path suffix `[key]`) and object properties (`checker.getPropertiesOfType`, `getTypeOfSymbolAtLocation`). Stop at primitives and literals. Keep a visited set per root for cycles. Paths look like `HandRecord.seats[].name`.
- Static form-field walk: `ts.createSourceFile` for every non-test `src/ui/**/*.tsx`. Visit `JsxSelfClosingElement`/`JsxOpeningElement` with tag `input`, `select` or `textarea`, and any element with a `contentEditable` attribute. Collect string-literal attribute values (`type`, `name`, `autoComplete`, `aria-label`, `placeholder`, `title`, `id`) and the static text parts of template literals. Also collect the JSX text of the nearest enclosing `<label>` element.

## 6. Behaviour specification

### SPEC-01: The built index.html CSP allows only 'self' for scripts, styles, connections and workers
- Verifies: AC#4, DoD#1
- Behaviour: Given `npm run build -- --outDir <tmp> --emptyOutDir` run with `TLH_E2E_NO_CSP` removed from the env, and exiting 0, When `<tmp>/index.html` is read and its CSP parsed, Then:
  - there is exactly one CSP meta;
  - its content equals `CONTENT_SECURITY_POLICY`;
  - `script-src`, `style-src`, `connect-src` and `worker-src` each equal `["'self'"]`, and `default-src` equals `["'self'"]`;
  - no directive anywhere contains `'unsafe-inline'`, `'unsafe-eval'`, `blob:`, `*` or `http`;
  - the meta's index in the file is lower than the first `<script` and the first `<link`.
- Verification: acceptance `tests/privacy/privacy-build.acceptance.test.ts::the built index.html Content-Security-Policy allows only 'self' for scripts, styles, connections and workers`

### SPEC-02: No tracking library or third-party runtime URL in the build or package.json
- Verifies: AC#2, DoD#1, DoD#8
- Behaviour: Given the same build and the repo `package.json`, When they are scanned, Then:
  - no key of `dependencies` or `devDependencies` matches `/analytic|telemetry|tracking|tracker|sentry|segment|mixpanel|amplitude|posthog|plausible|matomo|hotjar|datadog|newrelic|bugsnag|rollbar|logrocket|fullstory|gtag|heap/i` (dry run: none today);
  - no build file (`**/*.{js,css,html}` including `sw.js`) matches `/google-analytics|googletagmanager|\bgtag\(|sentry\.io|mixpanel|segment\.(io|com)|amplitude\.com|posthog|plausible\.io|matomo|hotjar|datadoghq|nr-data\.net|bugsnag|\brollbar\b|logrocket|fullstory|heapanalytics|clarity\.ms|sendBeacon/i` (dry run: none; `scrollbar` does not hit `\brollbar\b`);
  - every `https?://` URL in a build file has host `www.w3.org`, or starts with `https://react.dev/errors/` (A-11);
  - at least one `.js` file was scanned.

  The test also proves it can fail. Feeding the scanner a synthetic file `fetch("https://cdn.example.com/x.js")` returns the finding `third-party URL https://cdn.example.com/x.js in <name>`, and a synthetic `package.json` with `@sentry/browser` returns `tracking package @sentry/browser`.
- Verification: acceptance `tests/privacy/privacy-build.acceptance.test.ts::the build and package.json carry no tracking library and no third-party runtime URL`

### SPEC-03: No form field asks for personal details
- Verifies: AC#3, DoD#1
- Behaviour: Given every non-test `src/ui/**/*.tsx`, When the static form-field walk lists every `input`, `select` and `textarea`, Then:
  - the list holds at least one field from each of `SettingsScreen.tsx`, `GameConfigScreen.tsx`, `StatisticsScreen.tsx` and `table/Table.tsx`, at least 16 fields in total (16 today);
  - there are no `textarea` and no `contentEditable` elements;
  - every `input` has a literal `type` of `radio` or `checkbox` (so no field takes free text);
  - no field has an `autoComplete` attribute other than `off`;
  - no collected literal (attributes, template-literal text, enclosing `<label>` text) satisfies `isPersonalDataText`.

  A synthetic source `<label>Email<input type="email" name="email" /></label>` yields 3 findings (type, name, label), which proves the scan can fail.
- Verification: acceptance `tests/privacy/personal-data.acceptance.test.ts::no form field in the UI asks for personal details`

### SPEC-04: No stored record type holds personal details
- Verifies: AC#3, DoD#1
- Behaviour: Given the A-4 root types, When the static type walk lists every property path, Then:
  - the list contains `HandRecord.handNumber`, `SessionRecord.sessionId`, `SessionReport.hints.hinted`, `Settings.botBanter`, `LastConfig.styles` and at least one `TrendSummaryChunk.` path (proof that the walk reached every root);
  - the paths whose final property name satisfies `isPersonalDataText` equal exactly the A-6 allowlist `['HandRecord.seats[].name', 'SessionRecord.nextBotName', 'SessionRecord.seats[].name']`, sorted (no extra finding and no stale allowlist entry).
- Verification: acceptance `tests/privacy/personal-data.acceptance.test.ts::no stored record type holds personal details`

### SPEC-05: A full session requests only the app's own files, stores nothing personal and reports no CSP violation
- Verifies: AC#1, AC#3, AC#6, DoD#1, DoD#8
- Behaviour: Given a fresh context on `http://localhost:4174` (`test.use({ baseURL: 'http://localhost:4174', serviceWorkers: 'allow' })`), `context.on('request')` recording every URL and `context.on('requestfailed')` recording failures, the violation recorder and console filter, the paused clock (`installPausedClock`) and the A-7 stubs, When the test does the following:
  1. goes to `/` and sees the level-1 heading `TLH Trainer`;
  2. reads `document.querySelector('meta[http-equiv="Content-Security-Policy"]').content` and asserts it equals `CONTENT_SECURITY_POLICY` (proof that this is the CSP build);
  3. selects `New game`, sees the heading `New game`, and selects `Start game`;
  4. plays 30 hands per A-7. Hand 1's hint shows `Recommended: \S` and an `Equity \d` line. The `Hand #n review` panel shows for every hand where `reviewed` is true. Each next hand is dealt via `Deal next hand` when shown;
  5. selects `Leave table` and sees the level-1 heading `Session report`, then `clock.runFor(5000)`;
  6. opens Home, Statistics and Settings (A-7);

  Then:
  - exactly one report is stored, and the stored session has `handsPlayed === 30`;
  - the request list is non-empty, and every request URL has origin `http://localhost:4174` and a pathname in the A-3 app-file set;
  - the failed-request list is `[]`;
  - `window.__tlhCspViolations` is `[]`, and the console filter list is `[]`;
  - `personalDataKeys` over `readAllStores()` returns only paths ending in `seats[].name` or equal to `nextBotName`, and every stored seat with `kind === 'user'` has `name === 'You'`;
  - `localStorage.length === 0`, `sessionStorage.length === 0` and `document.cookie === ''`;
  - every `caches.keys()` name starts with `tlh-precache-`.
  - `waitForServiceWorkerControl` resolved before Leave table, and the cached `/index.html` from the `tlh-precache-*` cache contains `Content-Security-Policy` (SPEC-13, D-5).

  Runs in Chromium and WebKit.
- Verification: acceptance `e2e/privacy.spec.ts::a full session requests only the app's own files, stores nothing personal and reports no CSP violation`

### SPEC-06: A script and a fetch from another origin are blocked and reported
- Verifies: AC#5, DoD#1
- Behaviour: Given the 4174 page at Home with the violation recorder and the A-8 route, When `page.evaluate` does two things:
  - appends `<script src="http://third-party.invalid/probe.js">` and awaits its `load` or `error` event;
  - awaits `fetch('http://third-party.invalid/probe.json')` (catching the error);

  Then:
  - the script fired `error`, and `window.__tlhProbeRan` is `undefined`;
  - the fetch rejected with a `TypeError`;
  - the route was hit 0 times;
  - within 2 s (`expect.poll`), `__tlhCspViolations` contains an entry with `directive` matching `/^script-src/` and `blockedURI === 'http://third-party.invalid/probe.js'`, and an entry with `directive === 'connect-src'` and `blockedURI === 'http://third-party.invalid/probe.json'`.

  Runs in Chromium and WebKit.
- Verification: acceptance `e2e/privacy.spec.ts::a script and a fetch from another origin are blocked and reported`

### SPEC-07: Negative control — without the CSP the same probe succeeds
- Verifies: AC#5
- Behaviour: Given the same probe and route on `http://localhost:4173/` (the CSP-free e2e build), When it runs, Then:
  - the script fires `load`, and `window.__tlhProbeRan === true`;
  - the fetch resolves with status 200;
  - the route was hit 2 times;
  - `__tlhCspViolations` is `[]`.

  This proves SPEC-06 can fail. Both browsers.
- Verification: acceptance `e2e/privacy.spec.ts::without the CSP the same probe loads the script and the fetch`

### SPEC-08: CSP plugin unit behaviour
- Verifies: AC#4
- Behaviour: Given the pure helpers in `tools/privacy/csp-plugin.ts`, Then:
  - `injectCsp` on the source `index.html` text returns text containing the exact literal meta line from §5, directly after `<meta charset="UTF-8" />`. Every other line is unchanged.
  - `injectCsp('<html><head></head></html>')` throws the D-2 message. So does an input with two charset metas.
  - `cspPlugin({ enabled: true })` has `apply === 'build'`, and its `transformIndexHtml` returns `injectCsp(html)`.
  - `cspPlugin({ enabled: false })` returns `html` unchanged.
  - `CONTENT_SECURITY_POLICY` contains no `"`, so the attribute needs no escaping.
- Verification: unit `tests/privacy/privacy-helpers.test.ts`

### SPEC-09: Personal-data helper unit behaviour
- Verifies: AC#3
- Behaviour: Given the pure helpers in `tools/privacy/personal-data.ts`, Then:
  - `words('botName')` returns `['bot','name']`, `words('default-speed')` returns `['default','speed']`, and `words('scrollbar')` returns `['scrollbar']`.
  - `isPersonalDataText` is true for `Email`, `userName`, `Phone number` and `postcode`, and false for `Style for `, `stopTracking`, `scrollbar` and `default-speed`.
  - `personalDataKeys({ seats: [{ name: 'You' }, { name: 'Ava' }], email: 'x', n: { city: 'y' } })` returns `['email','n.city','seats[].name']`.
- Verification: unit `tests/privacy/privacy-helpers.test.ts`

### SPEC-10: The existing suites still pass unchanged
- Verifies: DoD#2, DoD#8, DoD#10
- Behaviour: With D-3 in place, the existing tests pass with no edit to any locked file:
  - the full e2e suite (both projects), including the Q-2, Q-3 and Q-4 specs, which run on the CSP-free 4173 build;
  - `tests/toolchain/build.test.ts`, `tests/pwa/precache.acceptance.test.ts`, `tests/ci/ci-shards.acceptance.test.ts`, `e2e/play-money.spec.ts` and `e2e/error-recovery.spec.ts`.

  `git diff main --name-only` lists no file named in any `locked_tests`. CI is green on `doit/TASK-13.5`.
- Verification: command `npx vitest run tests/toolchain/build.test.ts tests/pwa tests/ci/ci-shards.acceptance.test.ts && npm run e2e`

### SPEC-11: Project checks and untouched layers
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#9, DoD#12
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass, and coverage thresholds and golden spots hold. No file under `src/` changes, which means:
  - engine, bots, advice and stats are untouched (DoD#5, DoD#6 by construction; no playtest needed);
  - no screen is added or changed (DoD#7 and DoD#12 N/A);
  - there is no strategy content (DoD#9 N/A).
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src index.html`

### SPEC-12: Story documentation
- Verifies: DoD#11
- Behaviour: `docs/ui/privacy.md` covers:
  - the A-1 policy with one reason per directive;
  - D-1 (why build-only) and D-3 (two e2e servers, `TLH_E2E_NO_CSP` is for tests only);
  - what is stored on the device (IndexedDB stores, no cookies or localStorage);
  - how to confirm the CSP in DevTools.

  The story doc is published to Backlog.md.
- Verification: manual `grep -n "Content-Security-Policy" docs/ui/privacy.md`; `backlog doc list --plain` shows the TASK-13.5 doc.

### SPEC-13: The service worker precaches the CSP index.html (plugin order)
- Verifies: AC#4, AC#6
- Behaviour: Given the SPEC-01 build in `<tmp>` (CSP on), When `<tmp>/sw.js` and the output files are read, Then:
  - `index.html` is in `readPrecacheList(sw.js)`;
  - `<tmp>/index.html` contains the exact CSP meta line from §5;
  - the version string in `sw.js` (`const PRECACHE_VERSION = "<v>";`, `src/pwa/service-worker.js:19`) equals `precacheVersion(<tmp>, listOutputFiles(<tmp>))` (`tools/pwa/precache-plugin.ts:22-29`). Those bytes include the CSP `index.html`, so the cached copy is the CSP one.

  At runtime, SPEC-05 runs with service workers allowed on 4174. After the session, `page.evaluate` reads `(await caches.match('/index.html')).text()` from the `tlh-precache-*` cache. When a cached copy exists (registration completed), the test asserts it contains `Content-Security-Policy`. The test also asserts that `waitForServiceWorkerControl` (`e2e/support/offline.ts:12`) resolved before Leave table, so a cached copy always exists.
- Verification: acceptance `tests/privacy/privacy-build.acceptance.test.ts::the service worker precaches the CSP index.html`

## 7. Edge cases
- Source `index.html` loses or duplicates `<meta charset="UTF-8" />` → the build throws, and it never ships without a CSP (SPEC-08).
- `TLH_E2E_NO_CSP` leaks into a real build → SPEC-01 builds with the variable removed. SPEC-05 asserts the 4174 page carries the policy.
- A future library injects `<style>` or an inline script → SPEC-05 reports the violation (Chromium and WebKit).
- A future screen not on the SPEC-05 path is unchecked under CSP, because the other specs run CSP-free (Q-1). This is documented in `docs/ui/privacy.md` as a rule: add a screen visit to `e2e/privacy.spec.ts` when adding a screen.
- Service worker install still in flight during the session → its requests are same-origin `/assets/*` and `/index.html`, which pass A-3. A failed precache fetch would show in `requestfailed` (asserted `[]`).
- WebKit has no `script-src-elem` in older engines → SPEC-06 matches `/^script-src/`.
- A data: URL in CSS → allowed by `img-src data:` (A-1). Playwright does not log data: URLs as requests (existing same-origin logs pass, `e2e/report-hints.spec.ts:72-73`).
- Empty build or no `.js` → SPEC-02 asserts at least one `.js` was scanned.
- Concurrency of two builds at e2e start → different `outDir`s, no shared files.

## 8. Security considerations
- Trust boundary: the only untrusted input is anything injected into the page. The CSP blocks cross-origin scripts, styles, connections and workers, plus `<object>`, `<base>` hijack and cross-origin form posts (A-1).
- XSS hardening: no `'unsafe-inline'` or `'unsafe-eval'`. The bundle has no inline script (dry run). `frame-ancestors` cannot be set by meta. Clickjacking is not a concern for a local-only app (decision-10).
- `TLH_E2E_NO_CSP` is a build-time switch that removes a security control. It is set only in `playwright.config.ts` for the 4173 test server. SPEC-01 and SPEC-05 guard the real build, and `docs/ui/privacy.md` states it must never be set for a shipped build. → Q-1.
- Secrets, logging and telemetry: none. Violations are not reported to any endpoint (A-2).
- New dependencies: none (D-4).
- Randomness: N/A.

## 9. Non-functional
- Build time: the second e2e build adds about 0.3 s per CI shard (measured `vite build`).
- SPEC-05 is expected to take under 30 s per browser (A-9). The builder measures it and records the time.
- The vitest acceptance files each build once (about 0.3 s) and create one TypeScript program. They are expected to take under 15 s together.
- No runtime cost: one meta tag.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, open http://localhost:4173 in Chrome, DevTools → Elements shows the CSP meta in `<head>`, then play a few hands with Hint and a review and Leave table. The Console shows no "Content Security Policy" message, and Network shows only `localhost:4173` requests.
- New tests: `tests/privacy/privacy-build.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-13; `tests/privacy/personal-data.acceptance.test.ts` → SPEC-03, SPEC-04; `e2e/privacy.spec.ts` → SPEC-05, SPEC-06, SPEC-07; `tests/privacy/privacy-helpers.test.ts` → SPEC-08, SPEC-09.
- Judge end-to-end:
  1. `npm run build && npm run preview`.
  2. In Chrome, check the CSP meta, play a session with hints and reviews, and leave. Confirm that Console has no CSP message and Network shows only same-origin requests.
  3. In the console, run `document.head.append(Object.assign(document.createElement('script'), { src: 'https://example.com/x.js' }))` and see it refused.
  4. `npm run dev` still loads with HMR.
  5. `npx playwright test e2e/privacy.spec.ts` and `npx vitest run tests/privacy`.

## 11. Open questions
None. Q-1 to Q-4 were answered in `doit/TASK-13.5/qa.md` (auto-accepted, recommended options):
- Q-1: option A, two preview servers (D-3).
- Q-2, Q-3, Q-4: no locked-test edits; those specs run on the CSP-free 4173 build.

## 12. Clarifications log
See `doit/TASK-13.5/qa.md`.
