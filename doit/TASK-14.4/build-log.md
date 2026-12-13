## Build 1 (TASK-14.4)
- `CardBackSwatch` takes `selected`; wraps the unchanged swatch span in `span.card-back-preview` and renders an `aria-hidden` check mark badge (CheckPanel check) only when selected. SettingsScreen passes `selected={cardBackOf(settings) === value}`. CSS: 3px `#f2f3f5` outline offset 2px on `.settings-choice input:checked + .card-back-preview .card-back-swatch`; 18px black badge with a 1px light ring at top/right -7px, `pointer-events: none`.
- New tests: `tests/ui/card-back-marking.acceptance.test.tsx` (SPEC-01, SPEC-02; 2 tests) and `e2e/card-back-marking.spec.ts` (SPEC-03; Chromium + WebKit, both pass).
- Docs: `docs/ui/navigation.md` Card back paragraph and tests list.
- `npm run lint`, `npm run typecheck`: pass. `npm run format` run.
- `npm test`: 535 files passed, 12 skipped. Gate run 1 hit the coverage-dir lock from my concurrent run; gate run 2 overlapped the full e2e run and `tests/ui/bot-banter.acceptance.test.tsx` beforeAll timed out under the load (unrelated; passes alone, 4/4).
- `npm run e2e` (full, after npm test): 895 passed, 47 skipped, 0 failed.
- Scope: 362 changed lines vs budget 360 (warn), 6 files.
