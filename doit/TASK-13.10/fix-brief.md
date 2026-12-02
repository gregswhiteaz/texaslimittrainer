# Fix brief — TASK-13.10 (judge round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. SPEC-07 failed
- Expected: npm test passes and CI is green on doit/TASK-13.10
- Actual: CI 'Unit tests with coverage' fails on every pushed commit of the branch: the scaleReports unit case exceeds the default 5 s test timeout on the CI runner (6.4 s; 2.6 s locally)
- Observed via: gh run list / gh run view --log-failed for runs 46870989365 and 46866889820

## 2. [HIGH] J-1-01
- Problem: Expected: branch CI green, npm test passing on the CI runner. Actual: 'Unit tests with coverage' fails on both pushed CI runs because the tests/support/screen-scale.test.ts case 'scaleReports gives one valid stored report per ended session, in layout order' takes 6.4 s on the runner and hits vitest's default 5,000 ms timeout (2.6 s locally).
- Expected fix: Make that unit case reliably finish within its timeout on the CI runner (e.g. build reports for fewer sessions while still checking ids/order/validity, or give the case an explicit timeout with real headroom), without removing its assertions; then confirm the CI run for the new head is green.


## Orchestrator note
- Preferred fix: make the `scaleReports` unit test cheaper (smaller representative fixture/subset building) while keeping every assertion; an explicit per-test timeout is acceptable only alongside that, never instead of real speed (it runs in every push's unit job).
- Proof: run the file under coverage (`npx vitest run --coverage tests/support/screen-scale.test.ts`) and report the test's time; then push and confirm branch CI's "Unit tests with coverage" job is green.
