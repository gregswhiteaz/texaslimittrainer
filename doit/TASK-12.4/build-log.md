## BUILD (2026-12-01) — BLOCKED

What was done:
- Locked-test edits per D-7 (1)–(5), using Edit only, with nothing else changed. `npm run format` re-wrapped the edited `toBe(overlayWarning + W.length + RESET.length)` line in `tests/ui/storage-warning.acceptance.test.tsx` (formatting only; lint requires it).
- Store `deleteAllData()`, `ResetDataDialog`, Settings button/state, `onResetAll` plumbing (SettingsDialog, Table: one property), App `resetAllData()`, CSS, screen-list entry, e2e helpers `readAllStores` / `seedStoredEntries`, docs (navigation.md, settings.md).
- Judgment call (A-3): after a failed delete, focus goes to the dialog's Cancel. The `Reset all data…` button is inert behind the still-open modal, so it cannot take focus.
- New tests: `tests/storage/reset-data.test.ts` (SPEC-09, SPEC-10), `tests/ui/reset-data.acceptance.test.tsx` (SPEC-08), `e2e/reset-data.spec.ts` (SPEC-01…07, SPEC-11).

Commands and results:
- `npx vitest run tests/storage/reset-data.test.ts` — 2/2 passed. The first run failed: an explicit abort left both request and transaction errors null, so the code now falls back to an `AbortError` DOMException.
- `npx vitest run` on the SPEC-12 unit files plus the new markup test — 8/8 passed.
- `npx playwright test e2e/reset-data.spec.ts` — 15 passed, 1 skipped (SPEC-11 is Chromium only), 15.3 s.
- `npx playwright test e2e/settings.spec.ts e2e/settings-overlay.spec.ts e2e/storage-warning.spec.ts e2e/play-money.spec.ts` — 38/38 passed.
- `npm run lint` — clean. `npm run typecheck` — clean.
- `npm test` — FAILED: 499 files passed and 1 failed (12 skipped); 1965 tests passed and 3 failed (69 skipped). All 3 failures are in `tests/ui/play-money.test.ts` (`appScreens`): its fixed `UI_FILES` fixture has no `ResetDataDialog.tsx`, so the new `reset-data-dialog` SCREEN_LIST entry is reported as stale. The spec's sweep and D-7 miss this file. An attempt to apply the same fixture update TASK-12.3 made for SettingsDialog was denied by the permission classifier. See `blocked.json`.
- Not run because the build is blocked: full `npm run e2e`, and the `TLH_SLOW_TESTS=1` realistic-pace, speed-choice and table-speed runs.

## FIX (resolves BUILD blocked.json; Q-9 user-approved)
- Item 1: fixed. `tests/ui/play-money.test.ts`: added the `src/ui/settings/ResetDataDialog.tsx` entry to `UI_FILES` (same shape as SettingsDialog) and `'ResetDataDialog'` (sorted) to both expected dialog lists. Additions only (3 lines); no assertion removed or loosened.
- Item 2: fixed (full verification run):
  - `npm test`: 500 files passed, 12 skipped; 1968 tests passed, 69 skipped, 0 failed.
  - `npx playwright test` (chromium + webkit): 794 passed, 34 skipped, 0 failed (2.7 m).
  - `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts` (both browsers): 25 passed, 1 skipped (realistic-pace Chromium-only test on webkit), 0 failed (7.3 m).
  - `npm run lint`: clean. `npm run typecheck`: clean.

## FIX (review round 1)
- Item 1 [MAJOR]: fixed. `e2e/reset-data.spec.ts` gets a `holdGradeRequests` init script. It wraps `Worker.prototype.postMessage`, keeps back grade requests while `__tlhGradeHold` is set, and posts them again through `__tlhReleaseGrades()`. A new SPEC-06 test, "a hand write still waiting on its grades finishes before the reset clears it", holds the grades from hand 1 and plays the hand to its result. It asserts at least one grade is held and `hands` is empty, meaning writeHand is still in gradedDecisions and has opened no transaction. Then it clicks Delete everything and asserts the dialog is still visible with both buttons disabled, `hands` empty and the session start record still present. Finally it releases the grades and asserts first-use Home, every store empty, and every store still empty after 100 more slices. The existing held-transaction test is kept.
  - Mutation evidence: I temporarily removed `await tableWritesSettled();` from `resetAllData` (src/ui/App.tsx) and ran `npx playwright test e2e/reset-data.spec.ts -g "held|waiting on its grades" --repeat-each=3`. The new test FAILED 6/6 (3 chromium, 3 webkit). The failures were "dialog/buttons not found" at the disabled checks, or `waiting.sessions` length 0 instead of 1, because the clear had already committed. The old held-transaction test PASSED 6/6 without the await, which confirms the review finding. I restored the line afterwards, and `git diff src/` is empty.
- Orchestrator MINOR (SPEC-03): fixed. After the first reset and the default checks, the test starts a game and asserts the Action log toggle is `aria-expanded="true"` (the seed had `actionLog {collapsed:true}`). It then resets again from the table overlay (first-use Home, all stores empty) before the existing reload checks.
- Orchestrator MINOR (SPEC-07): fixed. Added `await expect(cancelButton(page)).toBeFocused()` after the failed delete.
- No assertion was removed or loosened. No src change.
- `npx playwright test e2e/reset-data.spec.ts --repeat-each=5` (both browsers): 85 passed, 5 skipped (SPEC-11 on webkit), 0 failed.
- `npm run lint` and `npm run typecheck`: clean. `npm run format`: no changes.
- `npm test`: 500 files passed, 12 skipped; 1968 tests passed, 69 skipped, 0 failed. (The gate's first attempt hit a coverage-directory lock because my own `npm test` was still running in the background. I waited for that run to exit before going on.)
- `npm run e2e`: 796 passed, 34 skipped, 0 failed (2.9 m).
