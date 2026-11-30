# Changes — TASK-5.8

- `src/ui/table/Table.tsx` — `TableViewProps.onSeeResults`; the `deal-next` button also shows on an over sit-and-go with a held review, reads "See results" and calls `onSeeResults`; `Table` passes `seeResults = () => onLeave(sessionId)`.
- `tests/ui/sit-and-go-see-results.acceptance.test.tsx` — new: SPEC-01..04 (static renders and the pinned e2e seeds).
- `e2e/sit-and-go-see-results.spec.ts` — new: SPEC-05..07 browser flow (Chromium, WebKit, axe, same-origin, timed-end hold).
- `e2e/support/hand-records.ts` — `act` (used by `playToResult(..., { play: 'call' })`) matches a sit-and-go Call with no $ ("Call 20", TASK-5.3); before, it matched only "Call $N".

No new dependencies.
