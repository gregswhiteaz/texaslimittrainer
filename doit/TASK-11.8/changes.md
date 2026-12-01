# TASK-11.8 changes

- `src/stats/healthy-ranges.ts` — row building moved into exported `styleRows(reference, counts, ranges)`; new `inRangeCount` and `RANGE_LABEL_KEYS`; `styleSection` calls `styleRows` with unchanged output (D-2).
- `src/stats/style-summary.ts` — new: `StyleBlock`, `StyleSummary`, `styleBlock`, `styleSummary` (last 1,000 filtered hands), `styleCountText`, `styleBasisText`, `STYLE_TITLE`, `STYLE_CHOOSE_SIZE`, `STYLE_WINDOW`, `STYLE_GOAL`.
- `src/stats/trends.ts` — `TrendHand.style` filled by `trendHand` from the hand fields (D-1, A-3); optional hand fields on `TrendSourceBase`; `StatisticsView.style` set by `filteredStatisticsView` (A-4).
- `src/ui/stats/StatisticsScreen.tsx` — the `StyleStats` section, last on the screen (D-3, D-4, D-5).
- `src/ui/report/ReportScreen.tsx` — uses the exported `RANGE_LABEL_KEYS` instead of its local copy (no markup change).
- `src/ui/styles.css` — `.stats-style*` rules (tile grid, sizes, label colours).
- `dreams/limit-holdem-trainer/storyboards/Stats.dc.html` — caption, range line on each tile, count line, report-format values.
- `docs/stats/trends.md` — "Style stats (TASK-11.8)" section and Tests entries.
- `tests/stats/style-summary.acceptance.test.tsx` — new acceptance test, SPEC-01..SPEC-07.
- `tests/stats/trends.test.ts` — SPEC-08 unit case and the `:777` edit (compares the view without `style`, asserts `style` present).
- `src/stats/style-stats.ts` — FIX r1: `handStyleCounts` counts a showdown (and a won showdown) only when the flop was seen, so showdowns <= sawFlop for an inconsistent stored record.
- `tests/stats/style-stats.test.ts` — FIX r1 regression case: `endedBy: 'showdown'` with a 0-2 card board gives `showdowns=0`.
- `e2e/statistics-style.spec.ts` — new Playwright spec, SPEC-09 and SPEC-10.

No new dependencies.
