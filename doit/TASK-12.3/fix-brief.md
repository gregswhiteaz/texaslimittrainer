# TASK-12.3 fix brief (orchestrator, resolves blocked-1.json)

Recorded deviation from the locked spec (judge on substance): spec D-6 missed `tests/ui/play-money.test.ts`, which fails 3 tests once SCREEN_LIST gains `settings-dialog`.

1. In `tests/ui/play-money.test.ts` (now unlocked for this edit only), using the Edit tool:
   - add `{ path: 'src/ui/settings/SettingsDialog.tsx', source: '<dialog ref={dialog}>…</dialog>' }` to `UI_FILES`;
   - add `'SettingsDialog'` after `'SaveFailedDialog'` in the two expected dialog lists.
   Additions only; keep the assertion count (13). Same shape as TASK-13.3 commit bac76b2c.
2. Run `npm test` (alone) and confirm 0 failures; run lint and typecheck.
Nothing else changes.
