# Build log: TASK-13.9

## BUILD (2026-12-02), BLOCKED on SPEC-03
- Wrote `tests/support/launch-speed.ts` and its unit tests, exported `seedScaleHands` from `e2e/support/hand-records.ts`, wrote `e2e/launch-speed.spec.ts`, added it to `e2e:slow`, and updated the `playwright.config.ts` comments.
- `npx tsc --noEmit -p .`: clean.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts`: 4 passed, 2 failed (1.1 min).
  - Passed: SPEC-01 wiring and SPEC-02 empty store, in chromium and webkit.
  - Failed: SPEC-03 (100,000 hands) in both browsers. The first timed launch settled with `data-paused="none"`, not `"shown"`.
- Cause: in the A-5 layout, the last session (s = 399) is a finished sit-and-go, because it has a `finishingPosition`. `findPausedSession` (`src/table/session-record.ts:405`) never offers that as paused, and `endFinishedSessions` (`src/ui/App.tsx:241`) ends it on Home. SPEC-03's "shown" cannot hold with the prescribed layout.
- Wrote `blocked.json` and stopped. The `docs/ui/splash.md` section (SPEC-08) is not written and no p95 lines are recorded. The full `npm test`, `npm run e2e`, the other slow suites, lint and format were not run.

## FIX (2026-12-02): resolve blocked.json (qa.md Q-1)
- Q-1 deviation: fixed. The launch-speed spec seeds with its own `launchScaleLayout()`: TASK-11.12's 400 × 250 layout with session 399 turned into a paused cash session (no `finishingPosition`). `tests/support/statistics-speed.ts` and `e2e/statistics-speed.spec.ts` are untouched. The seed check also asserts exactly one session without `endedAt`.
- Item 1 (SPEC-03 as written): fixed. Every timed launch expects `data-paused="shown"`. After the 200 launches, a check page confirms the store is unchanged: 100,000 hands, the same 400 session records, and no reports.
- Item 2 (SPEC-08): fixed. Added the "Launch time (TASK-13.9, REQ-055.4)" section and the Tests entries to `docs/ui/splash.md`. The Backlog doc publish (`backlog doc create`) is left to the orchestrator because `backlog/` is off-limits to the builder.
- Item 3 (DoD#1): `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts`: 6 passed (1.4 min). The p95 lines:
  - `Repeat launch (chromium, empty store): p95 100.00 ms over 200 launches (limit 3000 ms)` (median 94.30, min 83.60, max 117.70)
  - `Repeat launch (chromium, 100,000 hands): p95 105.40 ms over 200 launches (limit 3000 ms)` (median 101.50, min 94.70, max 119.50)
  - `Repeat launch (webkit, empty store): p95 115.00 ms over 200 launches (limit 3000 ms)` (median 105.00, min 96.00, max 120.00)
  - `Repeat launch (webkit, 100,000 hands): p95 119.00 ms over 200 launches (limit 3000 ms)` (median 106.00, min 98.00, max 124.00)
- Item 4:
  - `npm run format`: clean. `npm run lint`: 0 errors. `npm run typecheck`: clean.
  - `npm test` (run alone): 513 files passed, 12 skipped. 2024 tests passed, 69 skipped. Coverage thresholds hold.
  - `npm run e2e`: 820 passed, 38 skipped (3.6 min).
  - `TLH_SLOW_TESTS=1`, both browsers: realistic-pace 5 passed, 1 skipped (7.5 min); speed-choice 14 passed (11.5 s); table-speed 6 passed (18.2 s).
  - Gate runs build-1 and fix-5 failed only because the stop hook ran `npm test` while my own e2e or `npm test` run was still going (timeouts, then the vitest coverage-directory lock). They were not code failures.

## FIX (2026-12-02): J-1-01 strengthening (orchestrator brief)
- J-1-01 (SW guard could not fail): fixed. `timedLaunch` (used by the wiring test and by every timed launch through `timedLaunches`) now asserts that the `page.goto('/')` document response has `fromServiceWorker() === true`. It also asserts that `window.__tlhLaunchController`, which the init script records as `navigator.serviceWorker.controller?.scriptURL ?? null` at document start (before the app can re-register or `clients.claim()`), is `${ORIGIN}/sw.js`. The existing post-settle controller check is kept. No assertion was removed or loosened.
- Proof (scratch edits, reverted, not committed): after `firstVisit`, unregister every SW registration, then run the wiring test.
  - With both new guards: 2 failed, chromium and webkit, at `fromServiceWorker()` (Expected true, Received false).
  - With only the document-start controller guard (fromServiceWorker line removed in scratch): 2 failed, chromium and webkit (Expected "http://localhost:4174/sw.js", Received null).
  - The committed spec passes unchanged: `npx playwright test e2e/launch-speed.spec.ts`: 2 passed, 4 skipped.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts`: 6 passed (1.4 min). p95: chromium empty 98.10 ms, chromium 100k 106.40 ms, webkit empty 110.00 ms, webkit 100k 117.00 ms (limit 3000 ms).
- `npm test`: 513 files passed, 12 skipped. 2024 tests passed, 69 skipped. `npm run lint`: clean (exit 0). `npm run typecheck`: clean. `npm run format`: no changes.
