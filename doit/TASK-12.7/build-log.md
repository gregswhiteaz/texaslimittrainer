
## BUILD (blocked)
- Implemented SettingsScreen helpers + Deck colours fieldset and the App-root provider; applied D-5 (1), (2), (3).
- Wrote tests/ui/deck-colours.acceptance.test.tsx (SPEC-01..04): 4/4 pass.
- `npx vitest run` on the SPEC-09 unit list + new file: all pass except tests/ui/default-speed.acceptance.test.tsx
  "Default speed offers Rapid and Realistic ..." — D-5 (2) substring '<input type="radio" name="default-speed"'
  never matches disabled radios (React SSR renders `disabled=""` before `name`). Wrote blocked.json; stopped
  before the e2e spec (SPEC-05..08), docs and the full suite.

## BUILD (continued after blocked-1, Q-2 accepted)
- Applied amended D-5 (2): `tests/ui/default-speed.acceptance.test.tsx:42` → `occurrences(markup, 'name="default-speed"')` = 2 (Edit tool, one line).
- Wrote `e2e/deck-colours.spec.ts` (SPEC-05..08, SPEC-11): `npx playwright test e2e/deck-colours.spec.ts` → 8 passed (Chromium + WebKit).
- Docs: `docs/ui/navigation.md` Deck colours paragraph, styles paragraph "after the Deck colours group", test list entry.
- `npm run format`; `npm run lint` clean; `npm run typecheck` clean.
- `npm test` → 484 files passed / 12 skipped; 1941 tests passed / 69 skipped.
- SPEC-09 e2e list (settings, settings-overlay, default-speed, opponent-styles, auto-open-review, cards) → 72 passed.
- realistic-pace + speed-choice + table-speed (both browsers) → 24 passed, 2 skipped (slow-gated); realistic-pace with TLH_SLOW_TESTS=1 run separately (see below).
- No visual snapshot touched (default stays two-colour); no new Table timer.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts` → 5 passed, 1 skipped (7.6 min).
