# TASK-12.3 build log

## BUILD (2026-12-01)
- Added `src/table/frozen-wait.ts` (holdWait/resumeDelay), `frozen` option in `useTableSession` (D-3; done-step
  wait held with its remainder, resumed on unfreeze; `clockNow` read through a ref so no new effect deps churn),
  `paused` argument in `useSessionClock`, `SettingsContent` extracted from `SettingsScreen` (HTML checked
  byte-identical against HEAD with a throwaway probe, deleted), `SettingsDialog`, header gear control + open state +
  focus return + `clockTicking` in `Table`, `settingsOverlay` wiring in `TableScreen`/`App`, styles, screen list,
  copy list, docs, locked edits D-6 (Edit tool, additions only).
- Deviation (routine): the Close control calls `dialog.close()` and then `onClose()` directly instead of waiting for
  the dialog's `close` event. Under the paused clock Chromium delivered the `close` event only after 500 ms of fake
  time, so play resumed late (SPEC-08 measured a 1.5 s deal after closing). Escape still closes through the `close`
  event; a second `onClose` is harmless (idempotent).
- `e2e/support/table-harness-bundle.ts`: harness build now defines `__APP_VERSION__` (Table → SettingsDialog →
  SettingsScreen → app-version); without it 22 harness e2e tests failed to load the page.
- Commands:
  - `npm run lint` — pass. `npm run typecheck` — pass.
  - `npm test` — 1931 passed, 3 failed, 69 skipped. All 3 failures are in `tests/ui/play-money.test.ts` (fixture lacks
    SettingsDialog); my edit was refused by the permission check → `blocked.json`.
  - `npx vitest run` on the new tests: frozen-wait 1/1, settings-overlay 2/2, session-clock-freeze 1/1, screen-list 1/1.
  - `npx playwright test e2e/settings-overlay.spec.ts` — 9/9 Chromium, 9/9 WebKit.
  - SPEC-16 e2e list + realistic-pace, settings-save-failed, settings-save-held (both browsers): 138 passed, 2 skipped,
    22 failed before the harness define fix; the 22 (harness specs) rerun after the fix: 42 passed, 2 skipped.
  - Full `npx playwright test` (alone, Chromium + WebKit): 721 passed, 33 skipped, 0 failed (2.5 min).
- Stopped with `blocked.json` (SPEC-15: `tests/ui/play-money.test.ts` fixture needs `SettingsDialog`; edit refused).

## FIX (fix-brief: resolves blocked-1.json)
- Item 1: fixed — `tests/ui/play-money.test.ts`: added the `SettingsDialog` fixture to `UI_FILES` and `'SettingsDialog'` after `'SaveFailedDialog'` in both expected dialog lists (additions only; still 9 tests).
- Item 2: `npm test` (alone) — 1934 passed, 69 skipped, 0 failed. `npm run lint` — pass. `npm run typecheck` — pass.
