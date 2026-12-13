# Changes — TASK-14.4

- `src/ui/cards/PlayingCard.tsx` — `CardBackSwatch` takes `selected`; wraps the unchanged swatch span in `span.card-back-preview` and adds an `aria-hidden` check mark badge (`span.card-back-check`, the CheckPanel check) only when selected.
- `src/ui/settings/SettingsScreen.tsx` — passes `selected={cardBackOf(settings) === value}` to `CardBackSwatch`.
- `src/ui/styles.css` — `.card-back-preview` positioning, 3px `#f2f3f5` outline on the checked radio's swatch, the 18px black badge with a light ring at the swatch's top-right, `pointer-events: none`.
- `tests/ui/card-back-marking.acceptance.test.tsx` — new acceptance test (SPEC-01, SPEC-02).
- `e2e/card-back-marking.spec.ts` — new e2e journey (SPEC-03), Chromium and WebKit: greyscale marking and contrast, 44x44 at three widths, keyboard select and save.
- `docs/ui/navigation.md` — Card back paragraph describes the marking; the two new tests in the tests list.

No new dependency; no `package.json` change.
