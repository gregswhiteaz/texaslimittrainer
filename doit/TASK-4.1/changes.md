# TASK-4.1 changes

- `src/table/action-log.ts` — new: pure formatter `logEntries` over public hand history (actions, board, starting stacks, uncalled-bet return; no hole cards, D-1), `actionLog(table)` built from `playerView`, and `boardCardText` ("K♠", "10♥"). Implements A-1/A-3/A-4, D-3/D-4.
- `src/ui/table/ActionLog.tsx` — new: the "Action log" `<section>` with an `<ol>` of entries; a layout effect scrolls to the newest entry and sets `tabindex="0"` on the list only while it overflows (also on window resize), A-5/A-6.
- `src/ui/table/Table.tsx` — renders `ActionLog` in the right column of `.table-layout` whenever the review panel is not rendered (D-2).
- `src/ui/styles.css` — `.action-log` rules (the review panel's 400 px column box, list scrolling inside it, storyboard entry styles, focus outline).
- `tests/ui/table-copy.ts` — additive only: `'action-log'` and `'log-entry'` copy entries, `boardCard` placeholder, `'action-log'` in `BASE`, `'log-entry'` in `DECISION` and `HAND_OVER`.
- `tests/table/action-log.test.ts` — new unit tests: SPEC-02, 06, 07 (no-leak regression: scripted scenes, the type test and a 50-hand seeded sample that must include a fold, a muck and a showdown), 08.
- `tests/table/action-log.acceptance.test.ts` — new headless acceptance tests: SPEC-01, 03, 04 (1,000 seeded hands, which also run SPEC-07's card-token scan on every hand), 05.
- `tests/ui/action-log.acceptance.test.tsx` — new SSR acceptance test: SPEC-09.
- `e2e/action-log.spec.ts` — new Playwright spec (Chromium and WebKit): SPEC-10.

No new dependencies.
