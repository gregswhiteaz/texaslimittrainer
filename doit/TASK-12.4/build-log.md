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
