# Build log — TASK-14.5

## BUILD
- Added green (`#14532D`/`#86C99A`) and red (`#9E1B24`/`#EE9AA0`) to `LATTICE_COLOURS`; `LatticeBack` widened.
- `settings.ts`: `CARD_BACKS` constant, derived `CardBackSetting`, `parseSettings` checks against the list (D-3).
- Unit test edit (SPEC-07), new acceptance test (SPEC-01..05), new e2e journey (SPEC-06), gallery sections and
  visual spec entries (SPEC-08), docs row and sentences.
- E2E journey: `advanceToHand(page, 1)` returns when the header shows hand 1, before cards are dealt, so the test
  then `runUntil`s at least one face-down seat card is present (stable over `--repeat-each=3` in both browsers).
- Baselines: `npm run e2e -- e2e/cards.visual.spec.ts --update-snapshots=missing` wrote only the 4 new
  `*-darwin.png` files; existing baselines were compared and passed unchanged. No linux PNG touched.
- Commands: `npm run lint` OK; `npm run typecheck` OK; `npm test` 531 files passed / 12 skipped, 2080 tests
  passed / 69 skipped (coverage thresholds held); `npm run e2e` 883 passed / 47 skipped (sequential, after npm test).
  `git diff --stat main -- package.json` empty.
