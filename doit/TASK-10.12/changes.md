# Changes — TASK-10.12

- `src/table/session-record.ts` — optional `finishingPosition` on `SessionRecord`; `parseSessionRecord` rejects it on cash or outside whole 1..`config.players`.
- `src/table/session-report.ts` — optional `finishingPosition` on `SessionReport`, copied by `sessionReport` for a sit-and-go; validated by `parseSessionReport`; new `ordinal`, `finishingPositionText`; `'finish'` Result tile in `reportView`.
- `tests/table/session-report-finish.acceptance.test.ts` — new; SPEC-01, SPEC-02.
- `tests/table/session-report-finish.test.ts` — new; SPEC-04, SPEC-05, SPEC-06.
- `tests/ui/report-finish.acceptance.test.tsx` — new; SPEC-03.
- `e2e/report-finish.spec.ts` — new; SPEC-07 (Chromium and WebKit, axe, origin check).
- `docs/storage/reports.md` — `finishingPosition` field row, display rule, tests list.
- `docs/storage/sessions.md` — `finishingPosition` field row and validation rule.

No new dependencies.
