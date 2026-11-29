# TASK-2.10 changes

- `src/table/last-config.ts` — new, headless: `LastConfig`, `ConfigPrefill`, `LAST_CONFIG_KEY`, `lastConfigOf`, `parseLastConfig` (checks every `styles` index, sparse holes included; stake falls back to the $4/$8 `CASH_STAKES` member), `configPrefill`, reader/writer interfaces.
- `src/storage/hand-store.ts` — re-exports `LAST_CONFIG_KEY`; `readLastConfig()` / `writeLastConfig()` on the `meta` store (strict durability); `AppStore` gains the two interfaces. No DB version change.
- `src/ui/config/GameConfigScreen.tsx` — optional `last` prop; initial state from `configPrefill` once on mount; `onStart(config, preset)`; removed the now-unused local `isPreset`.
- `src/ui/App.tsx` — launch read of the record into `lastConfig` state, busy placeholder while pending, `startTable` helper that saves the record on every new-Table open (both `startGame` paths and `confirmEnd`); `EndPromptState` gains `preset`.
- `docs/storage/last-config.md` — new: record, key, fields, validation, when written, Reset note.
- `docs/storage/persistent-storage.md` — the `meta` table lists the `'lastConfig'` key.
- `tests/table/last-config.test.ts` — new unit test (SPEC-08), incl. a sparse `styles` case.
- `tests/storage/last-config-store.test.ts` — new fake-indexeddb test (SPEC-09).
- `tests/ui/game-config-prefill.acceptance.test.tsx` — new render acceptance (SPEC-02, SPEC-04, SPEC-07).
- `e2e/last-config.spec.ts` — new Playwright acceptance (SPEC-01, SPEC-03, SPEC-05, SPEC-06, SPEC-10).
- `e2e/players-choice.spec.ts` — locked test (TASK-2.2), unlocked by the orchestrator per Q-2: line 152 only now expects `label`.

No new dependencies.
