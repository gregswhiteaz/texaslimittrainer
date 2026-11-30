# Changes: TASK-5.6

- `src/table/table-view.ts` — `resumeSummary`: a sit-and-go shows `Level n` (n = `sitAndGoLevel(handsPlayed + 1)`) instead of the limits; doc comment updated. Cash unchanged.
- `tests/table/resume.acceptance.test.ts` — locked (TASK-2.6, unlocked per Q-3): re-pinned the sit-and-go Resume subtitle to `Sit-and-go · 6 players · Level 1 · 3 hands · paused` (one line).
- `tests/table/sit-and-go-levels.acceptance.test.ts` — locked (TASK-5.4, unlocked per Q-3): re-pinned the sit-and-go Resume subtitle to `Sit-and-go · 6 players · Level 4 · 30 hands · paused` (one line).
- `tests/table/resume-level.acceptance.test.ts` — new: SPEC-01..SPEC-04.
- `e2e/sit-and-go-resume-level.spec.ts` — new: SPEC-05 (Chromium and WebKit).

No new dependencies.
