## BUILD (TASK-14.2)

- Added `CardBackSwatch`, `withCardBack`, `CARD_BACK_LABELS` and the Card back fieldset; `.card-back-swatch` CSS; docs.
- Wrote `tests/ui/card-back-picker.acceptance.test.tsx` (6 tests) and `e2e/card-back-picker.spec.ts` (1 journey).
- `npm test`: 2085 passed, 69 skipped, 1 failed — `tests/ui/settings-overlay.acceptance.test.tsx` (TASK-12.x, locked
  earlier story test) expects exactly 7 `<input>` in the loading overlay; there are now 11 (4 Card back radios).
- `npx vitest run tests/ui/card-back-picker.acceptance.test.tsx`: 6/6 pass.
- `npm run e2e -- e2e/card-back-picker.spec.ts e2e/a11y-sweep.spec.ts`: 14/14 pass (Chromium, WebKit).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- BLOCKED: spec §2 forbids editing any locked acceptance test from earlier stories, but SPEC-01 necessarily adds four
  inputs that break the hard-coded count. See blocked.json.

## FIX 1 (TASK-14.2, resolves blocked-1)

- Item 1: fixed. Re-pinned `expect(inputs).toHaveLength(7)` to 11 in `tests/ui/settings-overlay.acceptance.test.tsx` (one line) and listed it in changes.md.
- Item 2: `npm test` exited 0 (coverage 90.64% statements). `npm run e2e` (full, run after npm test finished): 883 passed, 47 skipped, 2 failed. The failure is `e2e/settings.spec.ts:62` on chromium and webkit: a locked earlier-story e2e test hard-codes the Settings control list and Tab order, which don't include the four Card back radios. BLOCKED, see blocked.json.
- Note: one gate run collided with my own background `npm test` on the coverage dir lock. That wasn't a real failure.

## FIX — fix brief 2 (resolves blocked-2)

- Item 1: fixed. `e2e/settings.spec.ts` `expected` list now has 'Logo', 'Blue', 'Green', 'Red' after 'Four-colour'. The Tab `order` adds 'Blue' (the checked Card back radio on a fresh install) after 'Two-colour'. No other change and no assertion removed. Listed in changes.md.
- Item 2: fixed. `npm test`: 532 files passed / 12 skipped; 2086 tests passed / 69 skipped. `npm run e2e`: 885 passed, 47 skipped, 0 failed (4.2 min), including the settings 44x44 loop over the new radios. No CSS change was needed.
- Note: a gate run (fix-3) overlapped my e2e run, and heavy engine/playtest tests timed out under that load. A clean rerun of `npm test` with nothing else running was green.
