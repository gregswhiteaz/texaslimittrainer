# Changes — TASK-12.9

- `src/ui/settings/SettingsScreen.tsx` — `showsStorageWarning(recorded)`; optional `storageWarning` prop on `SettingsContent` and `SettingsScreen`; renders the warning paragraph at the end of Your data.
- `src/ui/settings/SettingsDialog.tsx` — optional `storageWarning` on `SettingsOverlayOptions` and `SettingsDialogProps`, passed to `SettingsContent`.
- `src/ui/table/Table.tsx` — passes `settingsOverlay.storageWarning` into the dialog props (no state, no timer).
- `src/ui/App.tsx` — `persistentStorage` state and `checkPersistentStorage()` (reads `readPersistentStorage()` on Home → Settings and the overlay's `onOpen`); passes `storageWarning` to the screen and the overlay.
- `src/ui/styles.css` — `.settings-storage-warning` (amber text).
- `docs/ui/navigation.md` — Settings screen and overlay now describe the storage warning.
- `docs/storage/persistent-storage.md` — "Reading the result" describes what Settings now does.
- `tests/ui/storage-warning.test.ts` — new unit test (SPEC-06).
- `tests/ui/storage-warning.acceptance.test.tsx` — new markup acceptance test (SPEC-05).
- `e2e/storage-warning.spec.ts` — new Playwright tests (SPEC-01 to SPEC-04); fix r1: null step starts from a settled no-warning state, granted checks re-asserted after the read settles.
- `doit/TASK-12.9/changes.md`, `doit/TASK-12.9/build-log.md` — doit work records.

No new dependencies.
