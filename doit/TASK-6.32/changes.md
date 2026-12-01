# Changes: TASK-6.32

- `src/playtest/shards.ts` — `REPORT_ONLY_LINE_UPS`; the five-Maniac `TAG strength` line ends `REPORTED (REQ-030.2: no pass bar)` and no longer counts toward `Result:` / exit code; `MILLION_USAGE` `--strength` sentence updated.
- `tests/playtest/maniac-report.acceptance.test.ts` — new acceptance test (SPEC-01, SPEC-02).
- `tests/playtest/shards.test.ts` — new unit `report-only strength line-ups` (SPEC-06); usage pin updated.
- `tests/playtest/million-strength.acceptance.test.ts` — locked (owner TASK-6.12), re-pinned per spec D-3 only: Maniac verdict `REPORTED …`, low-Maniac case `Result: PASS` / exit 0, `it` title reworded; all assertions kept.
- `dreams/limit-holdem-trainer/requirements.md` — REQ-030 statement, REQ-030.2 (D-4), fit criterion, changelog row 1.20.
- `README.md` — "TAG strength" paragraph: Maniac table reported only, exit rule for the two judged tables.
- `doit/TASK-6.32/changes.md`, `doit/TASK-6.32/build-log.md`, `doit/TASK-6.32/blocked.json` — work-folder records (blocked.json: stale gate base).

No new dependencies.
