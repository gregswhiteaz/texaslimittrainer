# TASK-5.11 changes

- `src/table/session-record.ts` — new pure `withLeftFinishingPosition(session)` (1 + bot seats holding chips for a sit-and-go record with no position; any other record returned as is); `finishingPosition` doc comment updated.
- `src/storage/hand-store.ts` — `ended()` applies `withLeftFinishingPosition` before building the report and stores the position with `endedAt` (only when it was added); doc comment.
- `tests/table/sit-and-go-leave.test.ts` — new unit test (SPEC-05).
- `tests/storage/sit-and-go-leave.acceptance.test.ts` — new fake-IndexedDB acceptance tests (SPEC-01..04).
- `e2e/sit-and-go-leave.spec.ts` — new Playwright spec, Chromium and WebKit, axe (SPEC-06, SPEC-07); pinned replay words [1, 1, 2, 3] recorded in its header comment.

No new dependencies.
