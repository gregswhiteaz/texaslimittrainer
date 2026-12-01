## Build (TASK-4.3)

- Added `src/storage/action-log-preference.ts` and the `meta`-store read/write in `hand-store.ts` (key `'actionLog'`, `{ collapsed }`, no DB_VERSION change).
- `ActionLog` gets a `div.action-log-head` row with a native `action-log-toggle` button; the `<ol>` is not rendered while collapsed. Props plumbed App → TableScreen → Table → TableView → ActionLog. App reads the preference once at launch (a toggle before the read settles wins) and writes on every toggle; failures log to console only.
- CSS for the head row and the 44 x 44 toggle; doc row in `docs/storage/persistent-storage.md`; copy entry `'log-toggle'` (+ `BASE`).
- Locked edits exactly as spec §3: `table.acceptance` (6 → 7 + toggle strip), `table-home.acceptance` (6 → 7), `action-log.acceptance` (no button → exactly one, the Collapse toggle), `e2e/table.spec.ts` (`|Collapse|Expand`). No other assertion touched.
- `e2e/support/table-scenes.tsx`: the scene page now holds `logCollapsed` state so the toggle can be clicked in the `flop-bet` scene (SPEC-01 browser part).
- New tests: `tests/ui/action-log-toggle.acceptance.test.tsx` (2), `tests/storage/action-log-preference.test.ts` (2), `e2e/action-log-toggle.spec.ts` (5 tests x 2 browsers). No long loops (unit tests run in milliseconds).
- Mutation spot-checks: (1) App ignoring the stored value → `collapsed carries into a new session and expanded survives a relaunch` fails; (2) parser accepting any truthy `collapsed` → both storage unit tests fail. Both reverted.
- Commands: `npm run format`; `npm run lint` pass; `npm run typecheck` pass; `npm test` pass (401 files passed, 11 skipped); `npx playwright test e2e/action-log-toggle.spec.ts --repeat-each 3` 30/30 passed.
- Gate build #2: PASS (675 lines, 17 files; warnings: lines 675 vs 650 budget, `e2e/support/table-scenes.tsx` outside the spec file list). Full `npm run e2e`: 541 passed, 21 skipped.
