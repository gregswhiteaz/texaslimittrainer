# TASK-4.3 changes

- `src/storage/action-log-preference.ts` — new: `ACTION_LOG_KEY` (`'actionLog'`), `parseActionLogPreference` (boolean `collapsed` or null), Reader/Writer interfaces (D-1, A-2).
- `src/storage/hand-store.ts` — `readActionLogCollapsed` / `writeActionLogCollapsed` on the existing `meta` store (strict durability), `AppStore` gains both interfaces, re-exports `ACTION_LOG_KEY`. No `DB_VERSION` change.
- `src/ui/table/ActionLog.tsx` — `div.action-log-head` row with the h2 and a native `action-log-toggle` button (`aria-expanded`, "Collapse"/"Expand"); the `<ol>` is not rendered while collapsed; the scroll/overflow effect also reruns on `collapsed` (A-7, D-3, D-4).
- `src/ui/table/Table.tsx` — `logCollapsed` / `onLogCollapsedChange` on `TableViewProps` and `TableProps`, passed to `ActionLog`.
- `src/ui/table/TableScreen.tsx` — passes the two props through to `Table`.
- `src/ui/App.tsx` — `logCollapsed` state, launch read (user's toggle wins, A-5; read failure logged, A-4), fire-and-forget write on toggle (failure logged, A-4) (D-2).
- `src/ui/styles.css` — `.action-log-head` row and `.action-log-toggle` (44 x 44 minimum, focus-visible outline).
- `docs/storage/persistent-storage.md` — `'actionLog'` added to the `meta` store's "Other keys" row.
- `tests/ui/table-copy.ts` — additive: `'log-toggle': ['Collapse', 'Expand']` entry and `'log-toggle'` in `BASE`.
- `tests/ui/action-log-toggle.acceptance.test.tsx` — new SSR acceptance test: SPEC-01, SPEC-02.
- `tests/storage/action-log-preference.test.ts` — new unit tests: SPEC-06, SPEC-07.
- `e2e/action-log-toggle.spec.ts` — new Playwright spec (Chromium and WebKit): SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-08.
- `e2e/support/table-scenes.tsx` — test-only scene page: the `TableView` is wrapped in a small `Scene` component holding `logCollapsed` state so the toggle works in the `flop-bet` scene (needed by SPEC-01's browser check; every scene still starts expanded).
- `tests/ui/table.acceptance.test.tsx` — locked edit (spec §3): button count 6 → 7 and the toggle stripped in the no-other-control check.
- `tests/ui/table-home.acceptance.test.tsx` — locked edit (spec §3): button count 6 → 7.
- `tests/ui/action-log.acceptance.test.tsx` — locked edit (spec §3): "no button in the section" → exactly one button, the `Collapse` toggle.
- `e2e/table.spec.ts` — locked edit (spec §3): `BUTTON_NAME` gains `|Collapse|Expand`.

No new dependencies.
