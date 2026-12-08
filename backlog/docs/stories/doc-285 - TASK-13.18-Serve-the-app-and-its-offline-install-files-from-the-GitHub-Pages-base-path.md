---
id: doc-285
title: >-
  TASK-13.18: Serve the app and its offline/install files from the GitHub Pages
  base path
type: other
created_date: '2026-12-08T17:27:00Z'
updated_date: '2026-12-08T17:27:00Z'
---
# TASK-13.18: Serve the app and its offline/install files from the GitHub Pages base path

Status: Done · Completed: 2026-12-08 · Epic: TASK-13 — Rely on a private offline app · Milestone: m-2 · Requirements: REQ-065.1, REQ-064.3 · Branch: doit/TASK-13.18

## What was asked
decision-12 (which supersedes decision-10) publishes the app at https://gregswhiteaz.github.io/texaslimittrainer/. Every build until now assumed the site root `/`. Served from a sub-path, the install manifest and the two `<head>` links would point at the wrong URLs. The acceptance criteria:
1. Under `/texaslimittrainer/`, every file loads from under that path and no request goes to the site root.
2. The manifest `id`, `start_url`, `scope` and every icon `src` sit under the base path.
3. After one visit, every screen still loads with the network off.
4. Chromium reports the build installable, with the TLH Trainer name and icons.
5. The default local build (`npm run preview`, http://localhost:4180/) behaves exactly as before.

Spec: doit/TASK-13.18/spec.md. The deploy job itself belongs to TASK-1.18.

## Assumptions made without asking — please review
No questions were asked (qa.md). All five assumptions are reversible.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The Pages build uses Vite's stock flag behind one script: `build:pages` = `vite build --base /texaslimittrainer/`. TASK-1.18 runs it and uploads `dist/`. | yes | Smallest option: no env var, no config branch. | Replace with an env var or Vite mode read in `vite.config.ts`. |
| A-2 | Manifest and head URLs are root-relative absolute paths with the base prefixed (`/texaslimittrainer/icons/icon-192.png`), not relative (`./icons/...`). | yes | AC#2 states the values that way, and the default build stays identical. | Emit relative URLs in `appManifest` and `installHeadTags`. |
| A-3 | The e2e Pages build is a new server on port 4177 (`dist-pages/`), not a sub-folder of `dist-csp`. | yes | `vite preview` serves one folder. Nesting under `dist` would let the root service worker control it and would break the AC#5 build. | Extend `tools/e2e/serve-updates.ts` with a path prefix. |
| A-4 | The sub-path journey runs with the production CSP and no test harness, in both browsers. Installability runs in Chromium only. | yes | It is what ships. `beforeinstallprompt` is Chromium-only. | Run on a CSP-free Pages build. |
| A-5 | "Every screen loads" offline means Home, Statistics, Settings and New game open and show their headings, then Start game shows the table header `Cash · 6 players · $4/$8 · Hand #1`. | yes | The app has no URL routes and every screen comes from one precached bundle. The full 20-hand offline session is already proven at `/`. | Repeat the 20-hand session under the sub-path. |

## Clarifications and decisions
- No questions asked.
- D-1: base chosen with `vite build --base` behind `npm run build:pages`.
- D-2: `appManifest(base = '/')` and `installHeadTags(base = '/')` prefix every URL. With the default they return today's values.
- D-3: the plugin reads `config.base` in `configResolved`, so Vite's normalised base is the single source of truth.
- D-4: one new e2e server (4177) serves `dist-pages` under `/texaslimittrainer/`.

## What was built
Only the install plugin still assumed the root. Vite already rebases scripts, styles, logo, advice worker and `sw.js`. The service-worker registration (`import.meta.env.BASE_URL`) and the worker's precache list (resolved against its scope) were already base-aware, so `src/` is untouched.

- `tools/pwa/install-plugin.ts` — `appManifest(base)` and `installHeadTags(base)` (replaces the `INSTALL_HEAD_TAGS` constant). The plugin reads `config.base` and uses it for the emitted manifest and the head links.
- `package.json` — `npm run build:pages`.
- `playwright.config.ts` — new web server on 4177: builds into `dist-pages/` and serves it with `vite preview --base /texaslimittrainer/`.
- `e2e/support/offline.ts` — `relaunchOffline` takes an optional `path` (default `/`).
- `e2e/pages-base.spec.ts` — new acceptance spec (SPEC-01..04).
- `tests/pwa/install-plugin.test.ts` — new unit tests (SPEC-05, 06).
- `tests/pwa/app-icons.test.ts` — fake resolved config gains `base: '/'`.
- `.gitignore`, `.prettierignore`, `eslint.config.js` — ignore `dist-pages`.
- `README.md` — Commands row for `build:pages`. `docs/ui/install.md` — "GitHub Pages build" section; e2e ports now 4173–4177.

Not touched: CI, `.github/`, the CSP, the service worker, the precache plugin, and all locked tests. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | e2e, both browsers: service worker controls `/texaslimittrainer/sw.js`; manifest and icon fetches return 200; every recorded request is on port 4177 under `/texaslimittrainer/` and none returns 400 or more | pass | `e2e/pages-base.spec.ts` |
| SPEC-02 | AC#2 | e2e: manifest `id`, `start_url`, `scope` and the three icon `src` values equal the expected base-prefixed strings | pass | same |
| SPEC-03 | AC#3 | e2e, both browsers: offline relaunch; Home, Statistics, Settings, New game and Start game work; every offline request answered by the service worker | pass | same |
| SPEC-04 | AC#4 | e2e, Chromium only (skipped in webkit with a stated reason): `beforeinstallprompt` fires; manifest name; icons decode at 192/512/512 | pass | same |
| SPEC-05 | AC#1, 2 | unit: manifest, head tags and plugin hooks carry the base | pass | `tests/pwa/install-plugin.test.ts` |
| SPEC-06 | AC#5 | unit: no base gives the exact TASK-13.12 root output | pass | same |
| SPEC-07, 08 | AC#5 | existing locked `install.spec`, `offline.spec` and `install-build.acceptance`; a default build served at 4180 has manifest scope `/` | pass | judge end-to-end |

- Suite: `npm test && npm run e2e` — Vitest 2047 passed, 69 skipped; Playwright 867 passed, 47 skipped; `npm run lint` and `npm run typecheck` clean.
- Gates: build-1 and fix-2/3/4 all PASS (4 gate runs, 391 changed lines).
- Build log: the default build's `manifest.webmanifest` and `index.html` are byte-identical (`cmp`) before and after.
- Judge round 1: PASS. The judge ran its own holdout, building the Pages build to another folder on port 4178 in a fresh full-Chromium profile and in WebKit, and repeated the journey on the default build at 4180. Integrity check passed: no special-casing, no mocks of the unit under test, no locked tests edited.

## Review
No blocking findings. The security review had no findings. The orchestrator wrote that file from the reviewer's report and corrected one point: `src/storage/hand-store.ts` opens IndexedDB `tlh-trainer`, which is already namespaced.

### Non-blocking review notes (deliberately not fixed)
- NIT `e2e/pages-base.spec.ts:120`: the spec text says "Back to Home", but the app's button is `← Home`. The test clicks the real label.
- NIT `playwright.config.ts:13`: the header comment line grew long.

## How to try it
- `npm run build:pages` builds the app into `dist/` for `/texaslimittrainer/`.
- `npm run preview -- --base /texaslimittrainer/` serves it, then open http://localhost:4180/texaslimittrainer/.
- `npx playwright test e2e/pages-base.spec.ts` runs the sub-path journeys. `npx vitest run tests/pwa/install-plugin.test.ts` runs the unit tests.
- `npm run build && npm run preview` still serves the root install at http://localhost:4180/.

## Run metrics
Questions asked: 0 · assumptions logged: 5 · review rounds: 1 · judge rounds: 1 · gate runs: 4 · escalations: 0 · sendbacks: 0 · changed lines: 391 against a budget of 330, over by about 18% (12 of 12 files). Most of the overage is the new e2e spec, which copies the `withFreshProfile` helper because `e2e/install.spec.ts` is locked.

## Known limitations and follow-ups
Caveat on AC#1: "no request goes to the site root" holds as the test measures it, but not for the browser's automatic favicon request. `index.html` has no `<link rel="icon">`, so the browser asks for `/favicon.ico` at the site root. Playwright does not record that request, so SPEC-01 passes as written. On GitHub Pages it would go to gregswhiteaz.github.io/favicon.ico and return 404. The default build has the same 404 at localhost.

- [trainer] J-1-01 (LOW): add `<link rel="icon">` to `index.html`, pointing at an existing icon under the base, via the install plugin's head tags. Pin it with a pages-base assertion that the page declares an icon under the base. Owner: TASK-1.18, or a small new task if the user wants it before deploy.
- [trainer] README and `docs/ui/install.md` still say the app "is not published anywhere". Update the wording once the site is live. Owner: TASK-1.18.
- [trainer] `/texaslimittrainer` without the trailing slash returns 404 in `vite preview`. GitHub Pages redirects it, so check the live URL. Owner: TASK-1.18.
- [trainer] The decision-12 body is empty, because the decision CLI only takes a title. Record the rationale and the supersession of decision-10 in its body. Owner: TASK-1.18, or any task that touches decisions.

Not tracked (infra, below the value bar): none.

## Lessons for the factory (proposals — not applied)
- Spec wording: an AC that says "no request goes to the site root" should name how it is measured. Playwright's request log misses the browser's own favicon probe, so a literal reading passed while a root request remained. A spec rule such as "list requests the test harness cannot observe" would have surfaced this before the judge.
- Spec text should use the UI's real button labels. SPEC-03 said "Back to Home" while the app's label is `← Home`, which cost a reviewer NIT and a build-log note.
- The scope budget was 330 lines and the run used 391. Counting the copied helper (about 20 lines) and the e2e spec up front would have set a realistic budget.
