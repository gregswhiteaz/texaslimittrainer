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
