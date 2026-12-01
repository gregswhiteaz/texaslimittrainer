## BUILD (2026-12-01)

- Added `showsStorageWarning` and the optional `storageWarning` prop (SettingsContent, SettingsScreen, SettingsDialog,
  SettingsOverlayOptions); Table passes it through (one property, no state/timer); App reads
  `readPersistentStorage()` on Home → Settings and on the overlay's `onOpen` (rejection logged, shown as `null`).
- `.settings-storage-warning { color: #ffb44c }`; docs updated (navigation, persistent-storage).
- Tests: `tests/ui/storage-warning.test.ts` (SPEC-06), `tests/ui/storage-warning.acceptance.test.tsx` (SPEC-05),
  `e2e/storage-warning.spec.ts` (SPEC-01..04).
- Commands:
  - `npm run lint` clean; `npm run typecheck` clean (after typing the e2e `putMeta` tuple); `npm run format` run.
  - `npm test` exit 0, coverage thresholds hold (statements 91.38%, branches 91.88%).
  - `npx playwright test e2e/storage-warning.spec.ts` 8 passed (Chromium + WebKit).
  - SPEC-07 e2e set + settings-save-held + realistic-pace + speed-choice + table-speed: 105 passed, 3 skipped
    (pre-existing skips), Chromium + WebKit.
  - SPEC-07 vitest set + new files: 12 files, 24 tests passed.
  - SPEC-08 `git diff --quiet main -- <untouched layers and locked tests>`: clean.
- No locked test edited; no visual snapshot affected.

## FIX round 1
- Item 1 [MAJOR] null-step-passes-on-stale-state: fixed. SPEC-01's null step now first sets `{ granted: true }`, opens Settings and waits for no warning (re-checked after 500 ms), then deletes the record and expects the warning (re-checked after 500 ms). Verified by temporarily mutating App.tsx to `setPersistentStorage(v ?? true)`: the test failed in Chromium and WebKit; App.tsx restored.
- Orchestrator MINOR (line 184): fixed. Fresh-context granted check now waits 500 ms and re-asserts no warning, as SPEC-02 does.
- No assertion removed. Commands: `npx playwright test e2e/storage-warning.spec.ts` 8 passed (Chromium + WebKit); lint and typecheck clean; prettier unchanged.
