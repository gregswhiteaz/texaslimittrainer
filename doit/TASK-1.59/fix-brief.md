# Fix brief — TASK-1.59 (judge round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. SPEC-03 failed
- Expected: The SPEC-03 acceptance test passes reliably in CI, so it can't turn main red again
- Actual: It failed once in 2 CI runs of identical code (WebKit, 'Expected: 1, Received: 2' at the in-flight precondition)
- Observed via: gh run view 46786801683 --log-failed; holdout reproduction of the test's setup with an early-returning navigation

## 2. [HIGH] J-1-01
- Problem: Expected: the new silent-worker self-tests (SPEC-03, and SPEC-04 which shares the same setup) pass reliably, since this task exists to make main CI green. Actual: branch CI on code identical to HEAD failed the SPEC-03 test in WebKit with 'Expected: 1, Received: 2' at the in-flight precondition. The setup's 'nothing in flight' poll can pass before the app has posted its own advice-worker 'ready' request; that request is then counted along with the silent worker's message.
- Expected fix: The silent-worker setup must wait until the app's launch has completed (its own 'ready' request has been posted and answered, e.g. the Home menu is no longer loading, as paused-clock-counter.spec.ts already does) before asserting or posting. The file is locked, so this needs a recorded locked-test edit, or an equivalent harness-side guarantee.


## Orchestrator note
- e2e/paused-clock-helper.spec.ts has been unlocked under TASK-1.59 for this fix (reason logged). Edit only the silent-worker setup to wait for the app launch (Home menu not loading) before polling/posting — strengthen only, keep every assertion and its expected value.
- Prove it: run paused-clock-helper.spec.ts and paused-clock-counter.spec.ts with --repeat-each=20 in both browsers (one run at a time), then the full `npm run e2e`.
