# Changes — TASK-14.3

## Source
- `src/table/settings.ts` — `CardBackSetting`, `Settings.cardBack`, `DEFAULT_SETTINGS.cardBack = 'blue'`, `parseSettings` reads a missing `cardBack` as `'blue'` and rejects other values.
- `src/ui/cards/PlayingCard.tsx` — `CardBackContext` (default `'blue'`); `CardBack` uses `back ?? context`.
- `src/ui/settings/SettingsScreen.tsx` — `cardBackOf(settings)`.
- `src/ui/App.tsx` — provides `CardBackContext` with `cardBackOf(settings)` at the root.
- `docs/storage/settings.md` — new field, missing-field rule, App context, tests list.

## New tests
- `tests/storage/settings-card-back.test.ts` — SPEC-01, SPEC-04, SPEC-05.
- `tests/ui/card-back-setting.acceptance.test.tsx` — SPEC-06, SPEC-07, SPEC-08.
- `e2e/card-back-setting.spec.ts` — SPEC-09, SPEC-10.

## Edited tests and fixtures (add `cardBack` only)
- `tests/table/settings.test.ts` — defaults and `other` gain `cardBack`; cardBack rows and the old-record test (SPEC-02, SPEC-03).
- `tests/storage/settings-store.test.ts` — `DEFAULTS` gains `cardBack: 'blue'`.
- `tests/storage/persistent-storage.test.ts` — upgraded read expects `{ ...settings, cardBack: 'blue' }`.
- `tests/storage/reset-data.test.ts` — typed `writeSettings` literal gains `cardBack`.
- `tests/ui/settings-events.acceptance.test.tsx` — typed Settings literal gains `cardBack`.
- `tests/ui/auto-open-review.acceptance.test.tsx` — typed Settings literal gains `cardBack`.
- `tests/ui/deck-colours.acceptance.test.tsx` — typed Settings literal gains `cardBack`.
- `tests/ui/default-speed.acceptance.test.tsx` — typed Settings literal gains `cardBack`.
- `tests/ui/bot-banter.acceptance.test.tsx` — typed Settings literal gains `cardBack`.
- `e2e/support/hand-records.ts` — the 6 version-4 default record mirrors gain `cardBack: 'blue'` (A-5).
- `e2e/default-speed.spec.ts` — `DEFAULTS` gains `cardBack`.
- `e2e/deck-colours.spec.ts` — `DEFAULTS` gains `cardBack`.
- `e2e/settings-save-failed.spec.ts` — `DEFAULTS` gains `cardBack`.
- `e2e/bot-banter.spec.ts` — `DEFAULTS` gains `cardBack`.
- `e2e/auto-open-review.spec.ts` — `DEFAULTS` gains `cardBack`.
- `e2e/bot-banter-replay.spec.ts` — `DEFAULTS` gains `cardBack`.
- `e2e/opponent-styles.spec.ts` — `DEFAULTS` gains `cardBack`.
- `e2e/settings-save-held.spec.ts` — `DEFAULTS` gains `cardBack`.

No new dependencies.
