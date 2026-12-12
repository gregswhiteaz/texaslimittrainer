## BUILD (TASK-14.1)
- Added lattice geometry + colour table to `src/ui/cards/card-art.ts` (grid-unit computation, 38 segments for 10x10, RangeError on bad input) and the `back` prop / Blue back art to `CardBack` (logo art kept behind `back="logo"`, `data-back` on root).
- New tests: `tests/ui/card-back.acceptance.test.tsx` (SPEC-01..06, Vitest part of SPEC-07), `tests/ui/card-back-lattice.test.ts` (SPEC-10). Edited `playing-card` (SPEC-09) and `table-display` acceptance tests, `e2e/table-display.spec.ts` (SPEC-08), `e2e/table-art.spec.ts` (SPEC-07), card gallery + `cards.visual.spec.ts` (SPEC-11).
- `e2e/cards.spec.ts`: "card back shows the decoded TLH logo" located every Face-down card on the gallery page (expected 1); the new `card-back-blue` section adds 2, so the locator is now scoped to the `card-back` (logo) section. Same assertions otherwise.
- `npm run e2e -- e2e/cards.visual.spec.ts e2e/table.visual.spec.ts --update-snapshots=all` → 4 passed; wrote 2 new `card-back-blue-*-darwin.png`, regenerated 2 `table-preflop-*-darwin.png` (inspected: white-bordered blue lattice on seat markers). Logo `card-back-*` baselines unchanged; no `*-linux.png` touched; no gh commands run.
- e2e (Chromium + WebKit): table-display, table-art, cards, card-gallery-open, home, avatar-badge, sit-and-go-empty-seat, next-hand, table, deck-colours, splash, install, both visual specs → all pass (54 + 46 + 42 passed, 2 skipped).
- `npm run lint` pass; `npm run typecheck` pass; `npm test` → 528 files passed / 12 skipped, 2068 tests passed / 69 skipped; lines 90.85 %.
- `git diff main -- package.json` empty.
- Gate runs 1–2 failed only because my own background `npm test` held the coverage directory lock at the same time; it has now finished.
