# TASK-5.5 changes

- `src/engine/sit-and-go.ts`: new pure `handsToNextLevel(handNumber)` (hands left in the current level, including this one; null at the final level).
- `src/table/table-view.ts`: `headerText` adds `Level n` / `Level 10 (final)` and `n hands to next level` / `1 hand to next level` for a sit-and-go; cash unchanged. `TableViewModel.header` doc gains a sit-and-go example.
- `tests/engine/sit-and-go.test.ts`: SPEC-09 unit test for `handsToNextLevel` and the engine file's import list.
- `tests/table/level-header.acceptance.test.ts`: new (SPEC-01..SPEC-06).
- `e2e/sit-and-go-level-header.spec.ts`: new (SPEC-07, SPEC-08).
- `tests/table/resume.acceptance.test.ts`: locked under TASK-2.6, unlocked (Q-1). The hand-1 sit-and-go header string re-pinned; nothing else changed.
- `tests/table/sit-and-go-levels.acceptance.test.ts`: locked under TASK-5.4, unlocked (Q-1). The hand-24 header string re-pinned; nothing else changed.
- `tests/table/table-size.acceptance.test.ts`: locked under TASK-2.2, unlocked (Q-1). The hand-1 sit-and-go header template re-pinned; nothing else changed.
- `e2e/sit-and-go-start.spec.ts`: locked under TASK-5.1, unlocked (Q-1). The hand-1 header regex and its comment re-pinned; nothing else changed.
- `tests/table/game-type.test.ts`: hand-1 sit-and-go header string re-pinned.
- `tests/ui/table-copy.ts`: `header` gains the three sit-and-go templates (A-4).
- `doit/TASK-2.2/state.json`, `doit/TASK-2.6/state.json`, `doit/TASK-5.1/state.json`, `doit/TASK-5.4/state.json`: written by the orchestrator's `doit.py unlock` (lock records).
- `backlog/tasks/task-2.2 - Choose-how-many-players-sit-at-the-table.md`, `backlog/tasks/task-2.6 - Resume-a-paused-session-from-Home.md`, `backlog/tasks/task-5.1 - Start-a-sit-and-go-where-every-player-has-1500-chips.md`, `backlog/tasks/task-5.4 - Raise-the-sit-and-go-limits-every-10-hands-on-the-published-schedule.md`: written by the orchestrator's `doit.py unlock` (unlock notes); not edited by the builder.

No new dependencies. No CSS change (SPEC-08 passes with default and wide fonts).
