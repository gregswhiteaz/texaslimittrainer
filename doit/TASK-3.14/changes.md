# TASK-3.14 changes

- `src/table/opponent-stats.ts` — new: `MIN_OBSERVED_HANDS`, `OpponentStatsView`, pure `opponentStats(table, counts, seat)` (labels from `STYLE_STAT_NAMES`, values via `styleStats`/`formatStat`, "—" below 10 hands, "over N hand(s)").
- `src/table/session-record.ts` — D-4: `observed` entries also write `postflopAggressive` and `postflopCalls`; validated as whole numbers >= 0 when present; restored as 0 when absent.
- `src/ui/table/useTableSession.ts` — D-2: returns `observed` counts as render state, set (via microtask) whenever the counts ref is updated.
- `src/ui/table/Table.tsx` — `TableViewProps.observed?`, open-panel state (`hover` / `tap`), bot-seat pointer handlers, document `pointerdown` close for a pinned panel, `.seat-stats` panel markup; `Table` passes the hook's `observed`.
- `src/ui/styles.css` — `.seat-stats` panel styles and z-index of the seat holding it.
- `e2e/support/table-scenes.tsx` — lazily built stats scenes `stats-20`, `stats-10`, `stats-9`, `stats-replaced` with their `observed` counts.
- `e2e/support/table-harness-bundle.ts` — new scene names in `TableScene`.
- `e2e/observed-resume.spec.ts` — locked (TASK-8.6, unlocked by the orchestrator for Q-1): expected-entries helper gains `postflopAggressive` and `postflopCalls`; no assertion removed or loosened.
- `tests/table/observed-record.test.ts` — unit expectations gain the two new entry fields (D-4).
- `tests/table/opponent-stats.acceptance.test.ts` — new: SPEC-01..04.
- `tests/table/opponent-stats.test.ts` — new: SPEC-07, SPEC-08.
- `e2e/opponent-stats.spec.ts` — new: SPEC-05, SPEC-06, SPEC-09; FIX r1: touch test taps the pinned seat again (closes), then reopens.

No new dependencies.
