# TASK-1.59 changes

- `e2e/support/paused-clock.ts` — new `countWorkerRequests` init script (per-worker in-flight request counter, exposed as `window.__workerRequestsInFlight()`; terminated workers drop out) and `settle(page, maxRealMs = 2000)` (three `MessageChannel` hops + poll until 0 in flight, silent 2 s real cap, never advances the fake clock). `installPausedClock` installs the counter first; `slicesUntil` (bounded and unbounded) settles before every check (D-2, D-3, A-1–A-4).
- `e2e/paused-clock-helper.spec.ts` — new harness self-test: SPEC-02 (forced late-reply race, red before the fix in both browsers), SPEC-03 (silent worker cap), SPEC-04 (terminated worker stops counting). Judge r1 fix: the silent-worker setup now waits for the Home menu to stop loading before the in-flight poll (locked-test edit, unlocked for J-1-01).
  - FIX r1: `useWorkerTimers` saves its axe timer worker as `window.__axeTimerWorker`; `restorePausedTimers` terminates it, so its unanswered posts drop out of the in-flight count. `settle` loop restructured with an explicit body (same behaviour).
- `e2e/paused-clock-counter.spec.ts` — new harness self-test (FIX r1; the helper spec is locked): an axe scan under the paused clock leaves 0 requests in flight; bounded `slicesUntil(page, …, 1)` waits ≥ 2 s real for a silent worker without advancing the fake clock.

No new dependencies. No `src/` changes. No locked file changed.
