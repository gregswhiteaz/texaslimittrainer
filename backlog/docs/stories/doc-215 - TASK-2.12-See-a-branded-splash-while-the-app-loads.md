---
id: doc-215
title: 'TASK-2.12: See a branded splash while the app loads'
type: other
created_date: '2026-11-29T08:09:00Z'
updated_date: '2026-11-29T08:09:00Z'
---
# TASK-2.12: See a branded splash while the app loads

Status: Done · Completed: 2026-11-29 · Epic: TASK-2 — Launch and set up a session · Milestone: m-2 · Requirements: REQ-001, REQ-060.3, REQ-061.3 · Branch: doit/TASK-2.12

## What was asked
On launch the app shows a splash with the TLH logo and a loading indicator until the rules engine and strategy data have loaded. Home then opens with no input. If loading fails, the splash shows an error and a Retry button, and Home stays closed. Retry reloads (Home if the data is now loadable, the error again if not). The splash reuses `src/assets/tlh-logo.jpg` and adds no second copy. Spec: doit/TASK-2.12/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-4 (autopilot) | Wording from the storyboard: alt "TLH Trainer", tagline "Practise fixed-limit Hold'em. Learn from every hand.", loading "Loading rules engine and strategy charts…". **The error line "TLH Trainer could not load its rules engine and strategy charts." is NEW (no source provided it), as is the button text "Retry".** Please review the error line. | yes | Storyboard has no error state | Edit the `SPLASH_*` constants in `src/ui/splash/SplashScreen.tsx` and the tests that import them |
| A-1 | "Loaded" means the shared advice worker answered a new `'ready'` request. Worker `error`/`messageerror`, or no answer in `STRATEGY_LOAD_TIMEOUT_MS` = 10,000 ms, is a failure; on timeout the client is disposed so Retry builds a new worker. | yes | The worker is the one asynchronous load of engine and strategy data | Change the constant or the gate |
| A-2 | The splash waits only for strategy data. App mounts afterwards and does its settings/last-config reads then. | yes | Avoids coupling to E13 migration errors | Also await those reads in `loadStrategy` |
| A-3 | The splash shows once per page load; Return Home from the error screen does not show it again. | yes | REQ-001 says "on launch" | Reset `launch` in `#returnHome` |
| A-4 | The "unloadable strategy data build" is a Playwright init script in `e2e/splash.spec.ts` that makes `advice.worker` Workers throw when `window.__tlhStrategyUnloadable` is true. No hook in production code. | yes | Keeps `src/` free of test flags and new requests | Add a build flag |
| A-5 | The splash is not added to the play-money screen list. | yes | It lives in AppRoot, like ErrorScreen, and shows no money | Add an AppRoot-level entry |
| A-6 | Layout: centred, dark theme, 440 px logo (max 90 %), indeterminate red (#d7262e) bar on #3a3f46, animation off under `prefers-reduced-motion`. | yes | Fits existing theme | Edit `.splash-*` CSS |
| A-7 | When the error appears, focus moves to Retry. A Retry in progress shows the loading state. | yes | Keyboard retry, alert announced | Remove the focus effect |

## Clarifications and decisions
- Q-1 (splash wording): auto-accepted by autopilot, recommended option (see table).
- D-1: the load gate is the advice worker's `'ready'` answer. Main-thread strategy modules stay statically bundled.
- D-2: new request kind `{ id, kind: 'ready' }`, `AdviceClient.ready()`.
- D-3: AppRoot holds `launch: 'loading' | 'failed' | 'ready'` with a per-attempt token so only the latest load sets state.
- D-4: splash markup and wording; no `<h1>`, so Home's "TLH Trainer" heading stays the only one.

## What was built
- `src/table/advice-service.ts` — `'ready'` request kind and value (no new import).
- `src/ui/advice/advice-client.ts` — `ready(): Promise<void>`.
- `src/ui/splash/strategy-load.ts` (new) — `STRATEGY_LOAD_TIMEOUT_MS`, `loadStrategy(client?, timeoutMs?)`; rejects on worker failure or timeout (disposing the client).
- `src/ui/splash/SplashScreen.tsx` (new) — loading state (logo, tagline, `progressbar` without `aria-valuenow`, `status` text) and failed state (`alert`, focused Retry button).
- `src/ui/AppRoot.tsx` — launch gate: ErrorScreen, else App when ready, else Splash. Load failures are logged with `console.error('Strategy data could not be loaded', error)`.
- `src/ui/styles.css` — `.splash-screen`, `.splash-logo`, `.splash-progress`, `.splash-retry`.
- `docs/ui/splash.md` (new) — what the splash waits for, failure, Retry, timeout, test mechanism.
- Tests (new): `tests/table/advice-ready.test.ts`, `tests/ui/strategy-load.test.ts`, `tests/ui/splash.acceptance.test.tsx`, `e2e/splash.spec.ts`.
- No new dependencies; no engine, bot, advice or stats changes.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | e2e launch test + render test (replies held 2 s; logo, progressbar, status, axe, same-origin requests) | PASS | Chromium and WebKit; judge holdout checked layout, colour, reduced motion |
| SPEC-02 | AC#2 | e2e: Home appears with no input | PASS | judge round 1 |
| SPEC-03 | AC#3 | e2e + render: alert, focused Retry, no Home, axe | PASS | judge round 1 |
| SPEC-04 | AC#4 | e2e: clear fault, Retry, Home on a new worker | PASS | judge round 1 |
| SPEC-05 | AC#5 | e2e: Retry while still failing shows error again | PASS | judge round 1 |
| SPEC-06 | AC#6 | render test: one logo asset, shared with Home | PASS | judge round 1 |
| SPEC-07 to 09 | AC#2, 3, 5 | unit tests: service answers ready; loadStrategy resolve/reject/timeout and dispose | PASS | judge round 1 |
| SPEC-10 | DoD#1,2,4,5,7 | `npm test`: 383 files, 1651 passed, 62 skipped; lint and typecheck clean; coverage held (92.48 % statements) | PASS | judge round 1 |
| SPEC-11 | DoD#10, 11 | CI run 46240281861 and Visual 46240281860 green on 18509f74; this document | PASS | CI |
| SPEC-12 | DoD#3,6,9,12 | Not applicable | PASS | spec |

- Full `npm run e2e`: 471 passed, 21 skipped, 0 failed; all 5 splash specs ran in both engines.
- Gates: build gate run 1 PASS (637 changed lines).
- Judge: round 1 PASS (12/12), test-integrity clean; only new test files, no existing test changed. Judge's manual run: 3 s held reply showed the splash then Home; forced failure showed the error and focused Retry; a silent worker showed the error after 10 s; Retry recovered.

## Review
No blocking findings in round 1 (code and security reviews).

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/ui/styles.css:400` — `.splash-retry` duplicates `.error-home`.
- MINOR `src/ui/splash/strategy-load.ts:25` — the non-Error wrap branch is unreachable.
- NIT `e2e/splash.spec.ts:172` — no refocus assertion after a keyboard Retry fails again (the judge's holdout verified refocus).

## How to try it
`npm run build && npm run preview`, open http://localhost:4173. To see the error, run the app in a browser with an init script that makes the advice worker throw (see `e2e/splash.spec.ts`). Tests: `npm test`; `npx playwright test e2e/splash.spec.ts`.

## Run metrics
Questions asked: 0 (1 auto-accepted Q&A) · assumptions logged: 7 in spec · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · changed lines: 637.

## Known limitations and follow-ups
- Splash waits only for strategy data, not IndexedDB reads (A-2); App's empty busy Game Config placeholder is unchanged.
- No launch-time limits or migration errors (REQ-055.4, REQ-054.3), service worker or offline mode (E13).
- Follow-ups: none worth a task. The two MINOR notes and the NIT are cosmetic or untestable and below the value bar.

## Lessons for the factory (proposals — not applied)
Nothing went wrong or slow in this run (one build, one review, one judge round, no send-backs).
