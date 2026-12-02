# Fix brief — TASK-12.4 (resolve BUILD blocked.json)

User-approved deviation (qa.md Q-9): `tests/ui/play-money.test.ts` is IN SCOPE for this task.

## 1. Bring tests/ui/play-money.test.ts in line with the new screen-list entry
- Problem: `npm test` fails 3 tests: "screen list entry reset-data-dialog matches no screen or dialog in the app" because the fixture `UI_FILES` has no `ResetDataDialog.tsx`.
- Fix: add a `ResetDataDialog.tsx` entry to the `UI_FILES` fixture (mirroring the SettingsDialog entry, as TASK-12.3 did in d570f2d0) and add `'ResetDataDialog'` to the two expected dialog lists. Additions only; remove or loosen no assertion.

## 2. Finish the BUILD verification that was not run
- Full `npm test` (0 failures), full `npm run e2e` (both browsers), and `TLH_SLOW_TESTS=1` realistic-pace, speed-choice and table-speed in both browsers; lint and typecheck.

Accepted judgment calls (no change needed): focus goes to the dialog's Cancel after a failed delete (A-3 adjusted); explicit abort rejects with AbortError.
