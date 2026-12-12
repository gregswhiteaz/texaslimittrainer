# Changes — TASK-14.5

## Source
- `src/ui/cards/card-art.ts` — `LatticeBack` gains `'green' | 'red'`; `LATTICE_COLOURS` gains green (`#14532D`/`#86C99A`, Q-1) and red (`#9E1B24`/`#EE9AA0`, Q-2).
- `src/table/settings.ts` — `CARD_BACKS` constant; `CardBackSetting` derived from it; `parseSettings` accepts all four values (D-3).
- `docs/storage/settings.md` — `cardBack` type row lists the four values; green/red sentence; invalid examples.

## Tests
- `tests/table/settings.test.ts` — green and red now accepted; `'GREEN'`, `'purple'` replace them in the rejected list (SPEC-07).
- `tests/ui/card-back-colours.acceptance.test.tsx` — new: SPEC-01 to SPEC-05.
- `e2e/card-back-colours.spec.ts` — new: SPEC-06 (stored Green back, no image request, axe).
- `e2e/support/card-gallery.tsx` — `card-back-green` and `card-back-red` sections (A-3).
- `e2e/cards.visual.spec.ts` — snapshots the two new sections (SPEC-08).
- `e2e/cards.visual.spec.ts-snapshots/card-back-green-chromium-darwin.png` — new baseline.
- `e2e/cards.visual.spec.ts-snapshots/card-back-green-webkit-darwin.png` — new baseline.
- `e2e/cards.visual.spec.ts-snapshots/card-back-red-chromium-darwin.png` — new baseline.
- `e2e/cards.visual.spec.ts-snapshots/card-back-red-webkit-darwin.png` — new baseline.

No new dependencies.
- e2e/cards.visual.spec.ts-snapshots/card-back-{green,red}-{chromium,webkit}-linux.png — Linux baselines from Visual run 49031883291 (update=true), added by the orchestrator (A-4); all other baselines unchanged
