# TASK-12.7 changes

- `src/ui/settings/SettingsScreen.tsx` — `deckColoursOf`, `withDeckColours`, and the `Deck colours` radio fieldset first in Display (D-1, D-2).
- `src/ui/App.tsx` — every screen wrapped in `DeckColoursContext.Provider value={deckColoursOf(settings)}` (D-3); the `switch` moved into a local expression, cases unchanged.
- `tests/ui/deck-colours.acceptance.test.tsx` — new acceptance tests SPEC-01 to SPEC-04.
- `e2e/settings.spec.ts` — locked edit D-5 (1): control list and Tab order gain the Deck colours radios.
- `tests/ui/default-speed.acceptance.test.tsx` — locked edit D-5 (2) as amended by Q-2: line 42 counts `name="default-speed"` = 2.
- `tests/ui/settings-overlay.acceptance.test.tsx` — locked edit D-5 (3): loading overlay input count 4 → 6.
- `e2e/deck-colours.spec.ts` — new e2e acceptance tests SPEC-05 to SPEC-08 and SPEC-11.
- `docs/ui/navigation.md` — "Display: Deck colours (TASK-12.7)" paragraph, styles paragraph now "after the Deck colours group", test list entry.

No new dependency.
