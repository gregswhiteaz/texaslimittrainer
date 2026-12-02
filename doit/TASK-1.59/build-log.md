# TASK-1.59 build log

## BUILD (round 1)

- Wrote `e2e/paused-clock-helper.spec.ts` first (SPEC-02, SPEC-03, SPEC-04), harness unchanged.
- **Red before the fix** — `npx playwright test e2e/paused-clock-helper.spec.ts --project=chromium --project=webkit`
  on the unchanged `e2e/support/paused-clock.ts`: 4 failed, 2 passed.
  - SPEC-02 failed in **both** Chromium and WebKit at the `Hand #1` check after `slices(page, 29)`:
    `Expected pattern: / · Hand #1$/  Received string: "Cash · 6 players · $4/$8 · Hand #2"` (the CI failure).
  - SPEC-04 failed in both (no `__workerRequestsInFlight` counter yet). SPEC-03 passed trivially (no settle yet).
- Changed `e2e/support/paused-clock.ts`: `countWorkerRequests` init script (installed first by
  `installPausedClock`), `settle(page, 2000)`, settle before every `slicesUntil` check (both forms).
- Test-setup fix found on the first green run: WebKit SPEC-04 read 1 in flight after terminate because the
  app's own advice-worker `ready` request on Home was still pending. `silentWorker` now polls the counter to 0
  before creating the silent worker. Also added a lower bound to SPEC-03 (settle really waits ≥ 2 000 ms), so
  it cannot pass with a no-op settle.
- Typecheck fix: `postMessage` override takes `(message, transferOrOptions?)` (the `Parameters<>` form picked
  only the last overload).
- Results after the fix:
  - `npx playwright test e2e/paused-clock-helper.spec.ts --project=chromium --project=webkit --repeat-each=5`: 30 passed.
  - `npm run e2e` (Chromium + WebKit): 775 passed, 33 skipped, 0 failed (2.6 min).
  - `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts --project=chromium --project=webkit`: 25 passed, 1 skipped (7.6 min).
  - `npm test`: 1965 passed, 69 skipped (498 files passed, 12 skipped).
  - `npm run typecheck`: clean. `npm run lint`: clean. `npm run format`: applied.
- `git diff main -- e2e/settings-overlay.spec.ts e2e/next-hand.spec.ts e2e/review.spec.ts e2e/save-failed.spec.ts src/`: empty.
- The first gate attempt failed only because my opt-in slow run still held port 4173. It finished before the retry.
- SPEC-06 (30x repeat-each per browser) left to the judge, as the spec says.

## FIX (review round 1)

- MAJOR counter-leaks-on-axe-timer-worker: fixed. `useWorkerTimers` stores its worker as `__axeTimerWorker`; `restorePausedTimers` terminates and deletes it. New self-test `e2e/paused-clock-counter.spec.ts::an axe scan under the paused clock leaves no worker request in flight` (0 in flight after the scan, then an unbounded slicesUntil returns in < 500 ms). Red without the terminate (Received: 2, both browsers).
- MINOR bounded-slicesuntil-settle-untested: fixed in the new file, because `e2e/paused-clock-helper.spec.ts` is locked. `bounded slicesUntil also waits out a silent worker before its check`: max=1, ≥ 2000 and < 3000 ms real, fake clock unchanged. Red with settle removed from the bounded loop (Received: 0).
- NIT empty-body-while-loop: fixed. `settle` now loops `while (elapsed < cap) { if (count === 0) return; }`.
- Runs: helper + counter + settings-overlay + next-hand + review + save-failed, chromium + webkit: 56 passed. All 55 `axeWithPausedClock` specs, chromium + webkit: 378 passed, 2 skipped. `npm run e2e`: 779 passed, 33 skipped (the existing opt-in slow tests). eslint + tsc clean. `npm run format` run.

## FIX (judge round 1)
- SPEC-03 / J-1-01 (HIGH): fixed. `e2e/paused-clock-helper.spec.ts` `silentWorker` setup now waits for the Main menu nav to lose `data-paused="loading"` (app's ready request posted and answered) before the `inFlight == 0` poll and the silent post, same as `paused-clock-counter.spec.ts`. Setup-only; no assertion removed or changed.
- Runs: helper + counter `--repeat-each=20` webkit: 100 passed; chromium: 100 passed. `npm run e2e`: 779 passed, 33 skipped (opt-in slow tests). Prettier clean.
