# Changes — TASK-14.1

- `src/ui/cards/card-art.ts` — `CardBackChoice`, `LatticeBack`, `BACK_BORDER`, `BACK_FIELD_INSET`, `LATTICE`, `LATTICE_COLOURS`, `LATTICE_STROKE_WIDTH`, `Segment`, `latticeSegments()` and `latticePath()` (analytically clipped diamond lattice).
- `src/ui/cards/PlayingCard.tsx` — `CardBack` gains `back` prop (default `'blue'`), `data-back` on the root; Blue back = white border rect, blue field rect, lattice path; logo art unchanged behind `back="logo"`.
- `tests/ui/card-back.acceptance.test.tsx` — new: SPEC-01..06 and the Vitest part of SPEC-07.
- `tests/ui/card-back-lattice.test.ts` — new: SPEC-10 unit tests for `latticeSegments` / `latticePath`.
- `tests/ui/playing-card.acceptance.test.tsx` — logo test renders `<CardBack back="logo" />`, checks `data-back` (SPEC-09).
- `tests/ui/table-display.acceptance.test.tsx` — seat marker test expects the small Blue back, no image.
- `e2e/table-display.spec.ts` — seat marker test expects a 30 x 42 Blue back with lattice, field inside, no image, axe clean (SPEC-08).
- `e2e/table-art.spec.ts` — "load no image" test also checks face-down backs have no image element or url() style (SPEC-07).
- `e2e/support/card-gallery.tsx` — `card-back` section renders the logo back explicitly; new `card-back-blue` section (standard + small Blue back).
- `e2e/cards.visual.spec.ts` — adds the `card-back-blue` section to the snapshot list.
- `e2e/cards.spec.ts` — "card back shows the decoded TLH logo" scopes its Face-down card locator to the `card-back` (logo) section, since the gallery now also holds two Blue backs.
- `e2e/cards.visual.spec.ts-snapshots/card-back-blue-chromium-darwin.png` — new baseline.
- `e2e/cards.visual.spec.ts-snapshots/card-back-blue-webkit-darwin.png` — new baseline.
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-darwin.png` — regenerated (Blue seat markers).
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-darwin.png` — regenerated (Blue seat markers).

No new dependencies. Linux baselines (`*-linux.png`) untouched; the orchestrator adds them (A-5).
- e2e/*-snapshots/{table-preflop,card-back-blue}-{chromium,webkit}-linux.png — Linux baselines from Visual run 49022501153 (update=true), added by the orchestrator (A-5)
