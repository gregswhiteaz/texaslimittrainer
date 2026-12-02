---
id: doc-276
title: 'TASK-13.8: Get new versions at the next launch, never mid-session'
type: other
created_date: '2026-12-02T07:55:00Z'
updated_date: '2026-12-02T07:55:00Z'
---
# TASK-13.8: Get new versions at the next launch, never mid-session

Status: Done (judge PASS, round 1) · Completed: 2026-12-02 · Epic: TASK-13 - Rely on a private offline app · Milestone: m-2 · Requirements: REQ-065 (REQ-065.2, REQ-065.3) · Branch: doit/TASK-13.8

## What was asked
A learner wants a new version applied only at the next launch, never mid-session. While version N runs, N+1 downloads in the background and waits (no `skipWaiting`, no forced reload). The next launch runs N+1, migrations run first, and Home shows "Updated to version N+1" once. The last-run version is kept in app meta so the notice does not repeat. Eight acceptance criteria: AC#1-3 background download and next-launch switch, AC#4-6 the notice (shown once, not on the same version, not on a fresh install), AC#7 a database newer than the build shows a "reload to get the latest version" screen instead of Home, AC#8 install fetches bypass the HTTP cache. Spec: doit/TASK-13.8/spec.md. The run was autopilot.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The notice shows when a valid stored version differs from `APP_VERSION` by string comparison (no semver ordering). | yes | The precache only serves the deployed build; semver would need a new dependency. | Add a semver compare and stay silent on downgrade. |
| A-2 | The notice appears only after the new record is committed. If the read or write rejects: no notice, one `console.error('App version could not be recorded', error)`. | yes | Keeps "once" true; same pattern as `requestPersistenceOnce`. | Show the notice even if the write fails. |
| A-3 | A stored value that is not `{ version: <non-empty string> }` counts as "no earlier version": overwritten, no notice. | yes | Same lenient parse as `parseActionLogPreference`. | Show the notice on an invalid record. |
| A-4 | The check runs once per page load: `launchUpdateNotice()` memoises one promise, first called from `App`'s mount effect (after `launchReady`, so after migrations). | yes | `launchReady` keeps its locked two-parameter signature. | Do the check inside `launchReady`. |
| A-5 | The notice shows on Home until the user leaves Home in that launch; it does not return on a later Home. No dismiss button. | yes | Matches "once"; a button would change Home's button count that locked markup tests assert. | Show on every Home, or add a dismiss button. |
| A-6 | `launchReady` turns a `VersionError` into `NewerDataError` (in `migrations.ts`), logs once, and rejects with it; this wins over a strategy failure. `hand-store.ts` still rejects with the raw `VersionError`. | yes | Locked storage tests assert the raw error; a locked UI test mocks `launch.ts` with only `launchReady`. | Wrap in the hand store (breaks locked tests). |
| A-7 | The e2e update server is one dependency-free Node process on ports 4175 (Chromium) and 4176 (WebKit), per-port deploy state, switched with `POST /__e2e/deploy?build=n\|n1` from the Node side. Files are served with `max-age=31536000`. | yes | Isolates the two projects and models a long-max-age host (AC#8). | Swap `dist/` behind 4173. |
| A-8 | `vite.config.ts` uses `TLH_E2E_APP_VERSION` when set, else `pkg.version`. E2e builds are `1.0.0` (N) and `1.0.1` (N+1) with the production CSP. | yes | Same pattern as `TLH_E2E_NO_CSP`; a version change also changes the bundle so the browser sees an update. | Copy a build and rewrite strings. |
| A-9 | In the e2e, "the service worker detects it" is the test calling `registration.update()`, the same soft check the browser runs at launch and navigation. | yes | Deterministic; needs no app hook (Q-3). | Add a visibility-change hook (Q-3 B). |
| A-10 | `e2e/update.spec.ts` stays in the normal suite. Measured about 7 s per project. | yes | Functional check, not a speed check. | Move to the slow group. |
| A-11 | Install keeps atomic `cache.addAll`, now given `new Request(url, { cache: 'reload' })` objects. One failed file still fails the install. | yes | Keeps TASK-13.4's install-fails rule. | Per-file `fetch` + `put` (loses atomicity). |

## Clarifications and decisions
All six questions were auto-accepted at the recommended option (autopilot, 2026-12-01). Listed for your review.

| Q | Question | Auto-accepted answer |
|---|---|---|
| Q-1 | Home notice text and presentation | One line `Updated to version <x>` as `<p class="home-update" role="status">` between header and menu; stays until the user leaves Home that launch; no dismiss button (D-2). |
| Q-2 | Screen for data newer than the build (AC#7) | Heading "A newer version of TLH Trainer is needed", two paragraphs ending "Close TLH Trainer and open it again, or reload the page, to get the latest version.", no controls (D-3). |
| Q-3 | When a running app looks for a new version | **Flag for review.** Option A: rely on the browser's own checks (at each launch and navigation); no app code, no timers (D-4). Consequence: a build deployed mid-session downloads at the next launch and applies at the one after, so **new builds apply two launches later**. Option B (`update()` on `visibilitychange`, about 10 lines, no timer) would apply a new build one launch sooner. |
| Q-4 | Stored last-run version | `meta` key `appVersion`, value `{ version }`, written on every launch whose version differs, including a fresh install; Reset data clears it (D-1). |
| Q-5 | Locked `e2e/last-config.spec.ts` (TASK-2.10) expects all meta values keyed `['granted']` | Skip the `appVersion` record in that loop. |
| Q-6 | Locked `e2e/reset-data.spec.ts` (TASK-12.4) expects meta to be exactly the persistent-storage record | Filter the `appVersion` entry before comparing. |
| Q-6 addendum | Same file, `launch()` poll keys and the expected sorted keys | Add `appVersion` to both. Re-pin only; no assertion removed. |

Other decisions: D-5 separate e2e update server; D-6 `VersionError` to `NewerDataError` in `launchReady`, `AppRoot` shows `NewerDataScreen` ahead of everything except the migration screen.

**D-7, locked-test edits (two tests):** `e2e/last-config.spec.ts` (owner TASK-2.10, test "a fresh install shows cash game, 6 players...") now skips the `appVersion` record in its meta loop; `e2e/reset-data.spec.ts` (owner TASK-12.4) has four re-pins for the new meta record. The judge's integrity check confirmed the edits match D-7 exactly and no other locked test changed.

**Orchestrator note for your review (no change made in this story):** `package.json` is still `0.0.0`, and you rebuild locally without bumping it. So in practice the "Updated to version" notice will not appear unless the version changes. Everything is proven with the e2e builds `1.0.0` and `1.0.1`. See follow-ups.

## What was built
How it works: the service worker (from TASK-13.4) already waits. Install now fetches every precache file with `cache: 'reload'`. On launch, after `launchReady` (migrations), `App` calls the memoised `launchUpdateNotice()`. It reads `meta.appVersion`. If a valid, different version is stored it writes the new one and, once the write succeeds, returns the text for Home. A fresh install or invalid record writes silently. If the database is newer than the build, `launchReady` rejects with `NewerDataError` and `AppRoot` shows the new screen, so nothing is written.

| Path | Purpose |
|---|---|
| `src/pwa/service-worker.js` | Install uses `Request` objects with `cache: 'reload'` (AC#8) |
| `src/storage/app-version-record.ts` (new) | `appVersion` key, reader and writer interfaces, lenient parser |
| `src/storage/hand-store.ts` | `readLastRunVersion` / `writeLastRunVersion` on the app store |
| `src/storage/migrations.ts` | `NewerDataError` |
| `src/pwa/update-notice.ts` (new) | `checkUpdate`, memoised `launchUpdateNotice`, `updateNoticeText` |
| `src/ui/splash/launch.ts`, `src/ui/AppRoot.tsx`, `src/ui/error/NewerDataScreen.tsx` (new) | AC#7 path and screen |
| `src/ui/home/HomeScreen.tsx`, `src/ui/App.tsx`, `src/ui/styles.css` | `updatedTo` prop, first-Home-only notice, `.home-update` |
| `vite.config.ts`, `playwright.config.ts`, `tools/e2e/update-server.ts`, `tools/e2e/serve-updates.ts` (new) | Two-build e2e update server and `TLH_E2E_APP_VERSION` |
| `.gitignore`, `.prettierignore`, `eslint.config.js` | Ignore `dist-update` |
| `docs/ui/offline.md`, `docs/ui/splash.md` | Documentation (includes `--workers 1` with `--repeat-each` for the update spec) |
| Tests | `tests/pwa/update-notice(.acceptance).test.ts`, `tests/pwa/service-worker.test.ts` (updated), `tests/ui/home-update.acceptance.test.tsx`, `tests/ui/newer-data.acceptance.test.tsx`, `tests/e2e-tools/update-server.test.ts`, `e2e/update.spec.ts`, `e2e/newer-data.spec.ts`, plus the two D-7 edits |

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 N+1 downloads, N stays | e2e, both browsers, plus judge real-build check | PASS | waiting worker installed, same controller, one document load |
| SPEC-02 | AC#2 ten more hands on N | e2e, plus judge 4 real-time hands | PASS | requests after deploy served by N's worker; Settings "Version 1.0.0" |
| SPEC-03 | AC#3 next launch runs N+1 | e2e offline relaunch, judge online relaunch | PASS | only the N+1 cache remains; Settings "Version 1.0.1" |
| SPEC-04 / 05 | AC#4-6 notice once, never on same version or fresh install | e2e, unit and acceptance tests | PASS | one `role=status` "Updated to version 1.0.1"; none on third launch or fresh install |
| SPEC-06 to 08 | `checkUpdate` on real storage, Home markup, helpers and failures | vitest on fake-indexeddb | PASS | 46 unit tests in 11 files (reviewer run) |
| SPEC-09 to 11 | AC#7 newer-data screen, in unit, browser and offline | vitest, e2e with axe | PASS | screen shown, nothing written |
| SPEC-12 | AC#8 cache bypass | vm unit test plus judge byte comparison | PASS | cached bytes are N+1's despite a one-year max-age |
| SPEC-13 | Update server | unit tests | PASS | traversal paths give 404; deploy switches build |
| SPEC-14 | Locked specs reading `meta` stay green | last-config, reset-data, offline, privacy, migration, persistent-storage, home | PASS | 70 passed, 2 skipped (builder) |
| SPEC-15 / 16 | Project checks, docs | `npm test`, lint, typecheck, format; docs read | PASS | |

- `npm test`: 512 files passed, 12 skipped (2021 tests passed, 69 skipped); coverage thresholds held. Playtest of 10,000 hands: 0 invariant violations.
- `npm run e2e` (both projects, three web servers): 818 passed, 34 skipped.
- Gates: 4 runs. Run 1 FAIL (timeouts), runs 2-4 PASS.
- Judge: 1 round, all 16 SPEC items PASS, integrity PASS, no blocking findings. Judge-written checks passed 6/6 in Chromium and WebKit against real builds with an online relaunch. A raw v5 database with a 1.0.0 record migrated to v6 with hands intact.
- CI: the judge re-ran one failed branch CI job, WebKit `e2e/session-clock.spec.ts` "a 1-hour pause is left out of the time and the pace". That test is unrelated to this story, passed 30/30 locally and passed on re-run. It is on the flake watch list.

## Review
Two rounds. Round 1 had no BLOCKER or MAJOR findings. The orchestrator sent four strengthening items, all fixed in 569383e1:
1. The first-Home-only notice rule (A-5) had no test. The "says so once" e2e now clicks "← Home" from Settings and asserts the notice is gone.
2. Check timing for the same-version relaunch. The test now waits for the `appVersion` read to succeed, then two animation frames, then asserts no notice.
3. A stale comment in `playwright.config.ts` now names the offline, privacy and update specs.
4. A docs note: use `--workers 1` with `--repeat-each` for `e2e/update.spec.ts` (per-port deploy state).

Round 2 reviewer confirmed with mutations that the new checks can fail: removing the `setLeftFirstHome(true)` line failed the e2e in both browsers, and dropping the `previous === current` guard failed it at the timing check in both browsers. No assertion was removed or loosened. `--repeat-each=3 --workers 1`: 24/24 passed.

### Non-blocking review notes (deliberately not fixed)
- NIT (security): `tools/e2e/update-server.ts:58` parses the URL outside a try/catch, so a malformed request target ends the test-only server. Local loopback only; worst case is a failed test run.
- NIT (security): `POST /__e2e/deploy` has no origin check, so a page open during an e2e run could switch the served test build. Hygiene only.
- Round 1 MINOR (shared port state under `--repeat-each` with several workers) was resolved by the docs note, not by code.

## How to try it
- `npm test` for unit and acceptance tests.
- `npx playwright test e2e/update.spec.ts e2e/newer-data.spec.ts --workers 1` for the update flow (starts the update server on 4175/4176 by itself).
- Use `--workers 1` with `--repeat-each` for the update spec.

## Run metrics
Questions asked: 6 (plus 1 addendum), all auto-accepted · assumptions logged: 11 · review rounds: 2 · judge rounds: 1 · gate runs: 4 · escalations: 0 · sendbacks: 0 · scope: 30 files and about 1465 lines changed, against a budget of 29 files and 1350 lines (warn only).

## Known limitations and follow-ups
- [trainer] Spike candidate (requirements-level, your call): `package.json` stays `0.0.0` and local rebuilds do not bump it, so the "Updated to version" notice will not appear in real use. Decide whether the version should change per build (for example a build hash or date) and what Settings should show. Owner: no existing task; it would touch the REQ-065.3 behaviour delivered here.
- Q-3 option B (`update()` on `visibilitychange`) is a user preference, not a defect; raise a task only if you want updates one launch sooner.

### Not tracked (infra, below the value bar)
- Two security NITs in the test-only update server (unguarded URL parse, deploy without origin check): no plausible real failure.
- WebKit `session-clock.spec.ts` 1-hour-pause CI failure: unrelated, passed on re-run, already on the flake watch list.

## Lessons for the factory (proposals — not applied)
- The first gate failed with timeouts (bot-banter, maniac, check-styles, games, style-bots) because the builder's own `npm run e2e` was running in the background at the same time. The same suite passed alone. Proposal: the builder prompt should say not to start a gate or `npm test` while a full e2e is still running.
- The `package.json` version point surfaced only in the orchestrator's note, after the spec was approved. Proposal: when a spec shows user-visible text derived from build metadata, the spec step should check the value the user actually builds with.
