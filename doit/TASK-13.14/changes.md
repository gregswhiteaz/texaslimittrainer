# TASK-13.14 changes (BUILD)

- `src/ui/table/useTableSession.ts` — modified: `retryInFlight` ref set synchronously in `retrySave` and cleared on settle, so a second Retry while a retry's write runs does nothing (D-1); `writeHand(hand, retry)` maps a retried `HandStore.add` `ConstraintError` to a saved write (D-2, A-1, A-2); local `isConstraintError` helper.
- `src/ui/table/SaveFailedDialog.tsx` — modified: Retry button ref; a `useEffect` focuses Retry when `retrying` goes from true to false (D-3).
- `e2e/support/write-faults.ts` — modified (test-only): `__tlhHandWritesStarted` counter with `handWritesStarted(page)`, and the "unreported write" fault (`armUnreportedWrite(page, count)`) that commits the hand write but reports an error to the app (A-4); the hand-write scope test factored into `handWrite`.
- `e2e/save-failed-retry.spec.ts` — new: SPEC-01, SPEC-02, SPEC-03 acceptance e2e (helpers copied from `e2e/save-failed.spec.ts`, A-3).
- `docs/storage/hand-records.md` — modified: "Write failure" (one write at a time, retry `ConstraintError` counts as saved, focus back on Retry) and "Immutability" (the retry case) (SPEC-05).

No new dependencies.
