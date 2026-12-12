# Changes — TASK-14.2

- `src/ui/settings/SettingsScreen.tsx` — `withCardBack`, `CARD_BACK_LABELS`, and the `Card back` fieldset (four native radios with swatches, order from `CARD_BACKS`) in the shared `SettingsContent`, directly after Deck colours.
- `src/ui/cards/PlayingCard.tsx` — new `CardBackSwatch` (aria-hidden wrapper around `<CardBack size="small" back={…} />`).
- `src/ui/styles.css` — `.card-back-swatch` rules so the swatch sits in the `.settings-choice` label row.
- `tests/ui/card-back-picker.acceptance.test.tsx` — new acceptance test (SPEC-01 to SPEC-06).
- `e2e/card-back-picker.spec.ts` — new e2e journey (SPEC-07), Chromium and WebKit.
- `docs/ui/navigation.md` — the Card back group in Display, and the two new tests in the tests list.
- `docs/storage/settings.md` — Reading bullet re-wrapped; note that the Settings Card back radios write `cardBack`.
- `tests/ui/settings-overlay.acceptance.test.tsx` — (TASK-12.3 test, unlocked per fix-brief) re-pinned the loading-overlay input count from 7 to 11 for the four Card back radios.
- `e2e/settings.spec.ts` — (unlocked per fix-brief 2) re-pinned the Settings control list (adds Logo, Blue, Green, Red after Deck colours) and the Tab order (adds Blue, the checked Card back radio on a fresh install).

No new dependency; no `package.json` change.
