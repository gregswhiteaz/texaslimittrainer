# TASK-11.10 changes

- `src/stats/style-summary.ts` — `StyleSummary` gains `{ kind: 'blocks' }` and loses `'choose-size'`; adds `STYLE_SIZE_ORDER`, `STYLE_NO_HANDS`, `windowBlock` (the TASK-11.8 window moved out of `styleSummary`) and `styleBlocks`; removes `STYLE_CHOOSE_SIZE`; `styleSummary` takes a `ReferenceSize`.
- `src/stats/trends.ts` — `filteredStatisticsView` builds one block per size under Table size All via `filterTrendData` per size (D-1).
- `src/ui/stats/StatisticsScreen.tsx` — `StyleBlockView` (TASK-11.8 markup wrapped in `.stats-style-block[data-reference]`) used by both modes; the empty All note shows `STYLE_NO_HANDS`.
- `src/ui/styles.css` — `.stats-style-block` and the divider/spacing between stacked blocks (Q-1, D-3).
- `docs/stats/trends.md` — "Table size All" bullet describes the per-size blocks; new tests listed.
- `tests/support/style-expect.ts` — new shared helpers (`FRACTIONS`, `sumCounts`, `expectedTiles`, `inRangeOf`, `tilesIn`) with no test-runner import, used by Vitest and e2e.
- `tests/stats/style-by-size.acceptance.test.tsx` — new acceptance tests for AC#1, AC#2, AC#3 (SPEC-01..03).
- `tests/stats/trends.test.ts` — replaces the choose-size assertions with the SPEC-04 `styleBlocks`, narrowing, unknown-size and empty-note cases.
- `e2e/statistics-style.spec.ts` — locked (TASK-11.8, unlocked for Q-3): lines 125-129 replaced exactly as spec §5 (D-2).
- `e2e/statistics-style-sizes.spec.ts` — new e2e: App flow under All, axe, request origin, layout at 1280x720 with default and wide fonts (SPEC-05, SPEC-06).

No new dependencies.
