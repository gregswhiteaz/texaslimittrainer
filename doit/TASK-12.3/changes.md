# TASK-12.3 changes

## Created
- `src/table/frozen-wait.ts` — pure `holdWait` / `resumeDelay`: the remaining next-hand / sit-and-go-end wait across a Settings freeze (D-4).
- `src/ui/settings/SettingsDialog.tsx` — `SettingsDialog` (modal overlay: heading, Close, save-failed alert, `SettingsContent` with h3 sections, Tab wrap; Close closes at the click) and `SettingsOverlayOptions` (D-2, D-5).
- `tests/table/frozen-wait.test.ts` — SPEC-12 unit test.
- `tests/ui/settings-overlay.acceptance.test.tsx` — SPEC-01, SPEC-14.
- `tests/ui/session-clock-freeze.acceptance.test.tsx` — SPEC-11 (happy-dom).
- `e2e/settings-overlay.spec.ts` — SPEC-02 … SPEC-10, SPEC-13 (Chromium and WebKit).

## Modified
- `src/ui/settings/SettingsScreen.tsx` — extracted and exported `SettingsContent` (heading level 2 or 3); `SettingsScreen` HTML byte-identical.
- `src/ui/table/Table.tsx` — header Settings gear control (only with `settingsOverlay`), `settingsOpen` state, `frozen` to the session, focus return, `SettingsDialog` slot, exported `clockTicking`.
- `src/ui/table/TableScreen.tsx` — passes `settingsOverlay` through.
- `src/ui/table/useTableSession.ts` — `frozen` option (D-3): no deal/bot step, done-step wait held with its remainder and resumed, clock paused.
- `src/ui/table/useSessionClock.ts` — `paused` argument.
- `src/ui/App.tsx` — passes `settingsOverlay` (settings, save-failed flag, `changeSettings`, clear-flag on open) to the Table.
- `src/ui/styles.css` — `.table-settings` (shares Home/Leave table rules, 44 × 44), `.settings-dialog*`, `.settings-section h3`.
- `e2e/support/screen-list.ts` — `settings-dialog` entry.
- `e2e/support/table-harness-bundle.ts` — harness build defines `__APP_VERSION__` (from package.json) like `vite.config.ts`; the Table now imports the Settings overlay, whose version line reads it, and without the define every harness page failed to load.
- `tests/ui/screen-list.acceptance.test.ts` — locked edit D-6 (1): `SettingsDialog` in the dialog list.
- `e2e/play-money.spec.ts` — locked edit D-6 (2): visits the Settings overlay on the resumed table.
- `tests/ui/play-money.test.ts` — orchestrator-approved fixture-only edit (spec deviation, fix brief): `SettingsDialog` in `UI_FILES` and in the two expected dialog lists.
- `tests/ui/table-copy.ts` — `settings: ['Settings']` copy entry (no scene).
- `docs/ui/navigation.md` — Settings row, Home-control line, new "Settings over the table (TASK-12.3)" section, interim sentence replaced.
- `docs/ui/play-money.md` — `settings-dialog` row.

## Dependencies
None added.
