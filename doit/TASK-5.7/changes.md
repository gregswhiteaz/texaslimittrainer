# TASK-5.7 changes

- `src/table/session.ts` — new `sitAndGoFinishingPosition` (user's position once the sit-and-go is over) and `sitAndGoEndDelay` (1,500 ms after a done hand that ended the sit-and-go, unless held); `'over'` doc comment updated.
- `src/table/session-record.ts` — `sessionRecord` writes `finishingPosition` when the sit-and-go is over; `findPausedSession` skips records that have it (A-3); doc comments.
- `src/ui/table/useTableSession.ts` — the timed end: when `sitAndGoEndDelay` is not null, calls `onLeft` once after the delay and the final write settle (shared `notify` guard with leave); `onLeft` and hook docs.
- `tests/support/table-scenarios.ts` — new `finishedWith(dealt, stacks)` helper: plays a dealt hand out by folds and sets final stacks by seat (2-, 4-dealt- and 9-player finished hands).
- `tests/table/sit-and-go-finish.acceptance.test.ts` — new: SPEC-01 to SPEC-06.
- `tests/table/sit-and-go-finish.test.ts` — new: SPEC-07, SPEC-08.
- `e2e/sit-and-go-finish.spec.ts` — new: SPEC-09, SPEC-10 (Chromium and WebKit, axe), pinned replay words recorded in its header comment.

No new dependencies.
