# TASK-11.11 changes

- `src/stats/trends.ts` — `G2_VERDICT_HANDS`, `G2Verdict`, `g2Verdict`, `g2VerdictText`, optional
  `StatisticsView.g2Verdict` set by `statisticsView` from `all` (one shared ordered array with `g2Target`, which now
  uses the same window-sum helper), `BB100_GOAL` = `Dashed line: break-even (G-3)` (Q-3).
- `src/ui/stats/StatisticsScreen.tsx` — `p.stats-g2-verdict[data-met]` as the last line of the Major-error card (Q-2).
- `src/ui/styles.css` — `.stats-g2-verdict` rules, green when met, amber when not.
- `dreams/limit-holdem-trainer/storyboards/Stats.dc.html` — the verdict line in the Major-error card (A-7).
- `docs/stats/trends.md` — "G-2 verdict (TASK-11.11)" section, BB/100 caption text, Tests list.
- `tests/stats/g2-verdict.acceptance.test.tsx` — new: SPEC-01..SPEC-06 (AC#1–AC#6).
- `tests/stats/trends.test.ts` — SPEC-07 unit cases (`g2 verdict after 5,000 stored hands`) and the `:246`
  `BB100_GOAL` edit.
- `e2e/statistics-g2-verdict.spec.ts` — new: SPEC-08 App flow 4,999 → 5,000 hands, filters, captions, axe,
  request origins; SPEC-09 layout at 1280×720 with default and wide fonts.

No new dependencies.
