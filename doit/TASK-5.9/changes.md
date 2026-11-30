# Changes — TASK-5.9

- `src/table/home-snapshot.ts` — modified: `homeSnapshot` adds a `finish` tile (label "Result", value from `reportView(report).tiles`) for a sit-and-go report with `finishingPosition`, between Hands and Major errors /100; `SnapshotTile` key/label unions widened; one `reportView` call reused for `bb100` and `finish`.
- `tests/table/home-snapshot-finish.test.ts` — created: unit tests for SPEC-04 and SPEC-05.
- `tests/ui/home-snapshot-finish.acceptance.test.tsx` — created: render acceptance tests for SPEC-01 and SPEC-03.
- `e2e/home-snapshot-finish.spec.ts` — created: Playwright acceptance tests for SPEC-02 and SPEC-06 (Chromium and WebKit, axe, same-origin, tile overflow with 1 px tolerance).

No new dependencies.
