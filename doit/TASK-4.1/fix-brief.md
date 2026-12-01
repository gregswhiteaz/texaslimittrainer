# Fix brief — TASK-4.1 (judge round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. SPEC-11 failed
- Expected: CI green on the branch (SPEC-11: 'CI is green on the branch').
- Actual: CI red: the SPEC-07 no-leak test, which runs 1,000 seeded hands under coverage in the unit job, takes about 44 s on the CI runner and times out at 30 s.
- Observed via: gh run view 46287588906 --log-failed

## 2. [HIGH] J-1-01
- Problem: Expected: branch CI green. Actual: CI run 46287588906 fails in 'Unit tests with coverage'. The SPEC-07 test 'the log never shows a hole card, only board cards' runs its 1,000-hand loop under coverage in about 43.6 s and hits its 30 s timeout. Locally it takes about 19 s, so the margin is too thin. The SPEC-04 1,000-hand acceptance test has the same cost (18.5 s locally under coverage) but runs in the sweeps job without coverage (8.5 s in CI).
- Expected fix: Make the SPEC-07 no-leak check finish well inside its timeout on the CI coverage runner, and keep the no-leak scan over SPEC-04's 1,000 seeded hands. For example, run that 1,000-hand scan once inside the SPEC-04 acceptance loop (sweeps job) and keep the scripted-scene checks plus the type test in the unit test. Then confirm the branch CI run is green.



---
## Orchestrator detail (same issue)
- **Fix:** keep the no-leak regression and its 1,000-hand reach without making CI slow. Do not just raise the timeout. Recommended:
  - In the unit test, keep the scripted scenes (`REVIEW_DEE_MUCKS`, `SHOWDOWN`) and run a small seeded sample (e.g. 50 hands) that still covers a fold, a muck and a showdown.
  - Move the full 1,000-hand card-token scan into the acceptance test's existing 1,000-hand loop, so the hands are not played twice.
  - Then check that the SPEC-07 wording is still met, with the full sweep now living in the acceptance file, and say so in `build-log.md`.
  - Show that the sample run takes well under 5 s locally with `--coverage`.
  - Show that a mutation leaking a folded hole card still fails both tests.
- **Constraint:** no assertion may be dropped. The checks move; they are not removed.
