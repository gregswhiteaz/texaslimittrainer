# Fix brief: TASK-4.1, CI (orchestrator)

## 1 [MAJOR] CI red: the no-leak unit test times out under coverage
- **Failing CI:** run 46287588906, job "Unit tests with coverage", on commit f275b0a5.
- **Failing test:** `tests/table/action-log.test.ts:164`, "the log never shows a hole card, only board cards". It hit the 30 s timeout and took 43.6 s. Locally it takes about 3 s.
- **Cause:** this unit test re-runs the 1,000 seeded hands that `tests/table/action-log.acceptance.test.ts` already plays (the reviewer's NIT flagged the duplicate loop). The CI unit job runs with coverage instrumentation, which makes the loop over 10× slower. The acceptance file is excluded from the coverage job, but the unit file is not.
- **Fix:** keep the no-leak regression and its 1,000-hand reach without making CI slow. Do not just raise the timeout. Recommended:
  - In the unit test, keep the scripted scenes (`REVIEW_DEE_MUCKS`, `SHOWDOWN`) and run a small seeded sample (e.g. 50 hands) that still covers a fold, a muck and a showdown.
  - Move the full 1,000-hand card-token scan into the acceptance test's existing 1,000-hand loop, so the hands are not played twice.
  - Then check that the SPEC-07 wording is still met, with the full sweep now living in the acceptance file, and say so in `build-log.md`.
  - Show that the sample run takes well under 5 s locally with `--coverage`.
  - Show that a mutation leaking a folded hole card still fails both tests.
- **Constraint:** no assertion may be dropped. The checks move; they are not removed.
