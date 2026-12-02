# TASK-12.4 changes

- `src/storage/hand-store.ts` — `deleteAllData()` on `AppStore`: one strict readwrite transaction over `db.objectStoreNames`, every store `clear()`ed; rejects with the first failed request's error, else the transaction's, else an `AbortError` (an explicit abort sets neither) (A-1, A-2).
- `src/ui/settings/ResetDataDialog.tsx` — new modal confirmation dialog (D-1, D-3, A-3): Cancel focused, Escape = Cancel, both buttons disabled and Escape ignored while deleting, failure alert; stops propagation of its cancel/close/keydown events so the Settings overlay ignores them (D-6). Refocuses Cancel after a failure.
- `src/ui/settings/SettingsScreen.tsx` — `Reset all data…` button last in Your data (D-2), the dialog's `closed/open/deleting/failed` state, focus back on the button after Cancel/Escape, optional `onResetAll` on `SettingsContent` and `SettingsScreen` (A-8).
- `src/ui/settings/SettingsDialog.tsx` — optional `onResetAll` on `SettingsOverlayOptions` and `SettingsDialogProps`, passed to `SettingsContent`.
- `src/ui/table/Table.tsx` — passes `settingsOverlay.onResetAll` to the overlay (one property).
- `src/ui/App.tsx` — `resetAllData()`: waits for `tableWritesSettled()`, calls `deleteAllData()` (logs and rethrows on failure), resets App state, closes the Table entry, shows Home; passed to the Settings screen and the overlay.
- `src/ui/styles.css` — `.settings-reset`; `.reset-data-dialog` / `-actions` / `-confirm` / `-cancel` join the shared dialog rules; overrides for the dialog's heading/text inside `.settings-section`; `.reset-data-error`.
- `e2e/support/screen-list.ts` — registers `reset-data-dialog` (`ResetDataDialog`).
- `e2e/support/hand-records.ts` — `readAllStores()` (every store as `[key, value]` pairs via cursor) and `seedStoredEntries()`.
- `e2e/reset-data.spec.ts` — new Playwright tests SPEC-01…SPEC-07, SPEC-11. Review r1: `holdGradeRequests` init script and a second SPEC-06 test that holds the grade replies, so the hand write has no transaction yet when Delete everything is clicked; SPEC-03 also starts a game after the reset (action log expanded) and resets again from the overlay; SPEC-07 checks Cancel is focused after a failed delete.
- `tests/storage/reset-data.test.ts` — new unit tests SPEC-09, SPEC-10.
- `tests/ui/reset-data.acceptance.test.tsx` — new markup acceptance test SPEC-08.
- `docs/ui/navigation.md` — Reset all data paragraph (screen, overlay, first-use Home).
- `docs/storage/settings.md` — "Reset all data" section and the new tests.
- Locked edits per D-7 (only the listed re-pins; Prettier re-wrapped the `storage-warning` overlay line):
  - `e2e/settings.spec.ts` — `'Reset all data…'` appended to the control list and the Tab order.
  - `e2e/settings-overlay.spec.ts` — Tab-wrap pair now `settings-reset>settings-dialog-close` / reverse.
  - `tests/ui/storage-warning.acceptance.test.tsx` — `RESET` constant; section end after warning + button (screen and overlay).
  - `tests/ui/screen-list.acceptance.test.ts` — `ResetDataDialog` in the dialog list.
  - `e2e/play-money.spec.ts` — visits `reset-data-dialog` from Settings (open, check, Cancel).
- `tests/ui/play-money.test.ts` — (user-approved Q-9, fixture-only, additions only) `ResetDataDialog.tsx` added to the `UI_FILES` fixture and `'ResetDataDialog'` to the two expected dialog lists.

No new dependencies.
