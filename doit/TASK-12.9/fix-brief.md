# Fix brief — TASK-12.9 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] e2e/storage-warning.spec.ts:null-step-passes-on-stale-state (code review)
- Where: e2e/storage-warning.spec.ts:152
- Problem: SPEC-01's deleted-record (null) step cannot fail if the App path maps null to 'no warning'. App keeps the previous read result (false, warning shown) until the new read settles (A-2), so after goHome + delete + openSettings the toHaveCount(1) assertions pass immediately on the stale value. The spec's edge-case section names this step as the App-level coverage of the null case.
- Evidence: Lines 150-155: goHome; setRecord(undefined); openSettings; expect(warningIn(yourData(page))).toHaveCount(1). Before this step persistentStorage === false, so the warning is already rendered when Settings mounts. A mutation such as `.then((v) => setPersistentStorage(v ?? true), ...)` in App.tsx checkPersistentStorage would still pass this test (the auto-retry succeeds before the read settles and there is no later re-check).
- Expected fix: Make the null step start from a no-warning state so the warning must appear because of the null read: e.g. go Home, set { granted: true }, open Settings and wait for toHaveCount(0), go Home, delete the record, open Settings and expect toHaveCount(1) (auto-retry). Alternatively keep the current order and add `await page.waitForTimeout(500)` then re-assert toHaveCount(1), as SPEC-02 does for the granted case.


Orchestrator note: `e2e/storage-warning.spec.ts` is unlocked for **strengthening only**. Edit it with the Edit tool and never remove an assertion. Also fix the MINOR at line 184: re-check after the read settles, the same way SPEC-02 does. Run one suite at a time.
