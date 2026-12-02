# Fix brief — TASK-12.4 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] e2e/reset-data.spec.ts:held-write-test-cannot-detect-missing-tableWritesSettled (code review)
- Where: e2e/reset-data.spec.ts:354
- Problem: No test checks that resetAllData waits for tableWritesSettled(). The SPEC-06 test holds the hand write with holdSessionsWrite, and that hook only holds the transaction open after IDBDatabase.transaction() has created it. IndexedDB already queues the later clear transaction (overlapping scope hands+meta+sessions) behind it. So the test passes in the same way if `await tableWritesSettled()` is deleted from App.resetAllData (src/ui/App.tsx:497). The disabled-buttons check and the empty-stores check both pass without the wait. The case that needs the await is a hand write that has not created its transaction yet (writeHand waits on gradedDecisions, then started.current, then database()). With the wait removed, the clear would commit first and the hand/session put would land after it, leaving a session behind on first-use Home. That case is not tested.
- Evidence: e2e/support/hold-writes.ts:30-50 calls transaction.call(...) before holding, so the held transaction already exists when Delete everything is clicked. IDB runs overlapping readwrite transactions in creation order (spec §5 Rules). No other test holds a write before its transaction exists.
- Expected fix: Make the held step come before transaction creation. For example, add an init-script hold that delays the hand write before its transaction is created. One way is to hold the advice worker's grade reply (wrap Worker.prototype message delivery or postMessage for grade requests) after the user's last action, so writeHand is still waiting in gradedDecisions when Delete everything is clicked. Then assert the dialog is still deleting, release the hold, and assert every store is empty. This test must fail if `await tableWritesSettled()` is removed from resetAllData. Keep the existing held-transaction test as well, or replace it.


## Also (orchestrator; same file, strengthening only)
- MINOR: in the SPEC-03 test, after the reset start a game and assert the action log is expanded (a collapsed `actionLog` record is seeded), proving the in-memory preference reset.
- MINOR: in the SPEC-07 test, assert Cancel `toBeFocused()` after a failed delete (A-3 adjusted).
- For the MAJOR: prove the new SPEC-06 test FAILS with `await tableWritesSettled()` temporarily removed from `resetAllData` (src/ui/App.tsx), then restore it; record the evidence in build-log.md.
