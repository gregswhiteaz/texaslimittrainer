---
id: doc-274
title: 'TASK-13.4: Use every screen offline after the first visit'
type: other
created_date: '2026-12-02T05:12:00Z'
updated_date: '2026-12-02T05:12:00Z'
---
# TASK-13.4: Use every screen offline after the first visit

Status: Done · Completed: 2026-12-01 · Epic: TASK-13 — Rely on a private offline app · Milestone: m-2 · Requirements: REQ-065.1, REQ-063.4, REQ-058.1 · Branch: doit/TASK-13.4

## What was asked
After one online visit, the app must work with the network off. It must launch (splash, then Home) and run the whole cash-game flow: Game Config, Table, Hint, Hand Review, Leave table and the Session Report. A check in every push must prove the offline file list matches the build output (AC4). Spec: doit/TASK-13.4/spec.md. Per decision-10 the app is not published, so "deployed" means the production build served locally at `/`.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Relaunch" means closing the page and opening a new page in the same Playwright context (keeps worker and cache), then `goto('/')` with the context offline. | yes | Closest stand-in for a browser profile. A probe showed the offline page is served by the worker and fails without it. | Reload the same page (weaker). |
| A-2 | The worker calls `clients.claim()` on activate and never `skipWaiting()`. | yes | The first page is controlled without a reload. New versions wait for the next launch (REQ-065.2, left to TASK-13.8). | Drop the claim, or add `skipWaiting`. |
| A-3 | Cache-first, versioned cache `tlh-precache-<16 hex of SHA-256 over every file's path and bytes>`. Activate deletes other `tlh-precache-*` caches only. | yes | Any output change changes the bytes of `sw.js`, so browsers detect new builds. | Network-first or unversioned cache. |
| A-4 | Every same-origin navigation gets the cached `index.html`. Uncached same-origin GETs fall through to `fetch`. Non-GET and cross-origin requests are not intercepted. | yes | The app has no URL routes. Passing unknown requests through is never worse than no worker. | Offline fallback page. |
| A-5 | Registered only when `import.meta.env.PROD` and `navigator.serviceWorker` exist, after `load`, at `BASE_URL + sw.js`. Failures are swallowed silently. | yes | Dev must not cache modules. Silent failure fits REQ-058 (no telemetry). | Register in dev; log a warning. |
| A-6 | The e2e suite blocks service workers by default (`serviceWorkers: 'block'` in `playwright.config.ts`). Only `e2e/offline.spec.ts` allows them. | yes | A worker would serve cached files and could change the many specs that use `page.route`, fake clocks, worker stubs and request logs. | Allow everywhere. |
| A-7 | The 20-hand offline session runs in the normal e2e suite, not the slow group. | yes | Measured 5.1 s in Chromium and 5.3 s in WebKit. | Move it to the opt-in slow group. |
| A-8 | Pinned replay words `[0x9e3779b9, 1, 2, 3]` and seating `[0, 0]`. Hand 1 is check/call to the result. Hands 2–20 fold. | yes | Deterministic. Hand 1 guarantees a hint and a review with equity numbers. Folding cannot bust the user. | Check/call every hand. |

## Clarifications and decisions
- Q-1 Hand-written service worker plus an in-repo Vite plugin, or vite-plugin-pwa/Workbox? Auto-accepted with the recommended answer: hand-written, no new dependency. It keeps the audit surface small (REQ-058), honours the custom `--outDir` used by the locked build test, and leaves update timing to TASK-13.8.
- Q-2 The builder BLOCKED on SPEC-02's wording. It expected a review panel for each of hands 2–20, but those hands are lone preflop folds, and a lone preflop fold opens no review (REQ-043.12, `src/table/review.ts:46`, locked `e2e/review.spec.ts`). Auto-accepted as a recorded deviation: the spec expects a review only when the user did more than a single preflop fold. Otherwise it asserts that no review opens. Hand 1 keeps the full grade and Equity checks.
- Deviation: the cache lookup uses `cache.match(request, { ignoreVary: true })`. `vite preview` sends `Vary: Origin` and the page's `crossorigin` script and CSS requests carry `Origin`, so a plain match missed in Chromium offline. The security review judged this safe: the cache holds only same-origin static files. It is unit-tested.
- Deviation: `tests/support/sandbox.ts` now lists `tools/pwa/precache-plugin.ts` in `CONFIG_FILES`, because the sandbox copies `vite.config.ts`, which now imports the plugin. Together with `ignoreVary` this makes 15 files against a budget of 14.

## What was built
- `tools/pwa/precache-plugin.ts` — Vite plugin `precachePlugin()` (build only, `closeBundle`). It lists every output file except `sw.js`, hashes them, renders the worker template and writes `<outDir>/sw.js`. It honours a custom `--outDir`. Helpers: `listOutputFiles`, `precacheVersion`, `renderServiceWorker`, `readPrecacheList`, `precacheProblems`.
- `src/pwa/service-worker.js` — the template. Install precaches the list with `addAll`, and a failure rejects `waitUntil`. Activate deletes older `tlh-precache-*` caches and claims clients. Fetch is cache-first for same-origin GETs, with navigations answered by `index.html`.
- `src/pwa/register-service-worker.ts` plus a call in `src/main.tsx` — production-only registration after `load`.
- `vite.config.ts` (plugin added), `playwright.config.ts` (`serviceWorkers: 'block'`), `eslint.config.js` (serviceworker globals for the template), `tests/support/sandbox.ts`.
- `e2e/support/offline.ts` (`waitForServiceWorkerControl`, `relaunchOffline`, `recordNetwork`) and `e2e/offline.spec.ts`.
- Tests: `tests/pwa/precache.acceptance.test.ts`, `precache.test.ts`, `service-worker.test.ts`, `register-service-worker.test.ts`.
- `docs/ui/offline.md` — documentation.
- No new dependencies. Screens added later are covered automatically, because the list comes from the build output. The manifest and icons (TASK-13.12) will also be picked up when they land.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC1 | e2e: offline relaunch reaches the splash, then Home, with no axe violations | Pass | `e2e/offline.spec.ts`, Chromium and WebKit |
| SPEC-02 | AC2 | e2e: offline 20-hand session with hints and reviews ends in a saved Session Report | Pass (with Q-2 deviation) | same spec |
| SPEC-03 | AC3 | Network log: no failures, all same-origin, every response from the worker | Pass | same test |
| SPEC-04 | AC1, AC3 | Negative control: offline without the worker fails | Pass | `e2e/offline.spec.ts` |
| SPEC-05 | AC4 | The precache list in the built `sw.js` equals the build output. Removing `index.html` is named in the failure. | Pass | `tests/pwa/precache.acceptance.test.ts` |
| SPEC-06–08 | AC4, AC1, AC3 | Unit tests for helpers, the worker in `node:vm` and registration | Pass | `tests/pwa`: 18 tests |
| SPEC-09 | DoD | Locked tests and the full e2e suite still pass | Pass | see below |
| SPEC-10 | DoD | lint, typecheck and `npm test`; untouched layers | Pass | see below |
| SPEC-11 | DoD | `docs/ui/offline.md` | Pass | file exists |

- `npm run lint` and `npm run typecheck` clean. `npm test`: 504 files passed, 12 skipped; 1986 tests passed, 69 skipped, 0 failed.
- Full e2e: the first run had 801 passed and 1 failed. The second run had 802 passed, 34 skipped, 0 failed (2.9 min).
- Slow group (`TLH_SLOW_TESTS=1`, realistic-pace, speed-choice, table-speed): 25 passed, 1 skipped.
- Locked tests (`e2e/offline.spec.ts`, `tests/pwa/precache.acceptance.test.ts`) were unchanged. Gates: 2 runs, both PASS.
- Judge: round 1, PASS. All 11 SPEC items passed, with no unproven AC or DoD item.
- One-time flake: WebKit `table-motion.spec.ts` "with reduce motion on no animation or transition runs" failed once in the first full e2e (3 animations). It passed 35 of 35 runs on its own with `--repeat-each=5`, and the next full run was green. The cause was not found, and it is probably unrelated to this task.

## Review
One round, with no blocking findings. The security reviewer found nothing reachable. It checked the scope, which can't be widened. It checked that non-GET and cross-origin requests aren't intercepted. It checked that there is no runtime caching, so nothing can poison the cache. It checked that no user input reaches the plugin, and that file names can't break out of the generated JS string. The code reviewer passed every rubric line.

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/pwa/service-worker.js:29`: install uses `cache.addAll(urls)` with the default HTTP cache mode. A server that sent `index.html` with a `max-age` could produce a mixed build. `vite preview` sends `no-cache`, so this can't happen today. Suggested fix: `new Request(url, { cache: 'reload' })`.
- MINOR `src/pwa/service-worker.js:13`: the `WorkerScope` JSDoc typedef declares fake `onLifecycle` and `onFetch` properties, only for indexed types. Suggested fix: two standalone typedefs.
- MINOR `tests/pwa/precache.acceptance.test.ts:29`: the AC4 reference listing reuses the plugin's `listOutputFiles`, so a bug in that helper would be on both sides. The concrete file assertions and the unit test's nested-file case reduce the risk. Suggested fix: an independent `readdirSync` walk.
- NIT `e2e/offline.spec.ts:151`: the "no review" check (`toHaveCount(0)`) passes at once, even if the button would appear a moment later. Hand 1 carries the full review checks.

## How to try it
- `npm run build && npm run preview -- --port 4173`. Open `http://localhost:4173/` once, then turn the network off and reload.
- `npx playwright test e2e/offline.spec.ts`
- `npx vitest run tests/pwa`
- Development note: after a rebuild the browser keeps serving the old build until every tab is closed, or until the worker is unregistered in DevTools. See `docs/ui/offline.md`.

## Run metrics
Questions asked: 2 (both auto-accepted) · assumptions logged: 8 (A-1 to A-8) · review rounds: 1 · judge rounds: 1 · gate runs: 2 · escalations: 0 · changed lines: 850 across 15 files (budget 14 files, 950 lines).

## Known limitations and follow-ups
- [trainer] Add an AC to TASK-13.8 (it touches the same worker): precache at install with `{ cache: 'reload' }` so a new worker can never store a stale `index.html` next to new assets. Source: the MINOR finding at `service-worker.js:29`. It is hardening only and doesn't cause a failure today.
- Not tracked (below the value bar): the `WorkerScope` JSDoc typedef cleanup; the independent reference listing for the AC4 check (the check still fails if the plugin drops or misses files); the instant "no review" assertion at `offline.spec.ts:151` (hand 1 carries the review checks); the one-time WebKit `table-motion` flake, which passed 35 of 35 on rerun and the next full run, so it is not a reproducible failure.
- Out of scope, by design: manifest and install flow (TASK-13.12), update UX (TASK-13.8), CSP (TASK-13.5), repeat-launch speed (TASK-13.9).

## Lessons for the factory (proposals — not applied)
- Spec writing: SPEC-02 contradicted a locked rule (a lone preflop fold opens no review, REQ-043.12) and A-8's fold plan. This blocked the build and cost a Q&A round. The spec step should check each "appears for every hand" claim against the existing review-opening rules and locked specs.
- Spec writing: the file budget missed `tests/support/sandbox.ts`, which copies config files. A spec that adds an import to `vite.config.ts` should list it. The budget check could grep for config-file lists.
