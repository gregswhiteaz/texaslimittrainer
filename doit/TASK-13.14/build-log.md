# TASK-13.14 build log

## BUILD (2026-12-02)
- Test support first: `e2e/support/write-faults.ts` gained `handWritesStarted` and `armUnreportedWrite` (the transaction's own `oncomplete` setter routes the app's handler to `onerror`, so the write commits but `completed()` rejects with `null`).
- New `e2e/save-failed-retry.spec.ts` (3 tests × chromium/webkit).
- Red, on today's app code (`npx playwright test e2e/save-failed-retry.spec.ts`): 5 failed, 1 passed.
  - SPEC-01 (both browsers): failed at `expect(dialog).toBeHidden()` — the dialog stayed open. This is the symptom of the second write (`ConstraintError`) that the double activation started. The test stops there, before the `handWritesStarted - n0` = 1 check, so the count of 2 was not read directly. (A probe with the fix stashed was not possible: git is orchestrator-only.)
  - SPEC-02 (both browsers): failed at `expect(dialog).toBeHidden()` — the retry's `ConstraintError` left the dialog open.
  - SPEC-03: webkit failed at `toBeFocused()` (Received: inactive); chromium passed, as the spec predicts (WebKit only).
- Fix: `useTableSession.ts` `retryInFlight` ref guard + `writeHand(hand, retry)` mapping a retried `add`'s `ConstraintError` to saved. `SaveFailedDialog.tsx` refocuses Retry on `retrying` true → false.
- Docs: `docs/storage/hand-records.md` "Write failure" and "Immutability".

Commands:
- `npx playwright test e2e/save-failed-retry.spec.ts e2e/save-failed.spec.ts` — 22 passed.
- `npm run format` — run. `npm run lint` — pass. `npm run typecheck` — pass.
- `npm test` — exit 0: 518 files passed, 12 skipped; 2042 tests passed, 69 skipped.
- `npm run e2e` — exit 0: 846 passed, 46 skipped.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts` (chromium + webkit) — exit 0: 25 passed, 1 skipped (7.8 min).
