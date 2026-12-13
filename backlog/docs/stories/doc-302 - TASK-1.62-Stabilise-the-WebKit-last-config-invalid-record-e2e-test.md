---
id: doc-302
title: 'TASK-1.62: Stabilise the WebKit last-config invalid-record e2e test'
type: other
created_date: '2026-12-13T05:05:00Z'
updated_date: '2026-12-13T05:05:00Z'
---
# TASK-1.62: Stabilise the WebKit last-config invalid-record e2e test

Status: Done · Completed: 2026-12-12 · Epic: TASK-1 — Prove the game headlessly · Milestone: m-4 · Requirements: n/a (guards TASK-2.10 REQ-012.1/012.2) · Branch: doit/TASK-1.62

## What was asked
`e2e/last-config.spec.ts:345` failed once on WebKit in CI (run 49022653605): it expected one `Last configuration could not be read` console error and got two. Make the test stable without weakening it. Spec: doit/TASK-1.62/spec.md.

Cause: a race in the test harness, not an app bug. The app reads the last config once per page load. The test seeded the invalid record while the first page's launch read could still be pending, so the old page and the reloaded page both logged the error.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Unlock `e2e/last-config.spec.ts` (locked by TASK-2.10) for added lines only. Auto-accepted under autopilot. | yes | The fix has to live in that spec | Revert the 8 added lines |
| A-1 | Flush with `flush(page)` inside `reloadWithLast`, just before seeding, not in `launch()` | yes | The race only matters where the test writes under a live app; same helper TASK-1.60 used | Move the call into `launch()` |
| A-2 | `launch()` honours opt-in `TLH_E2E_MC_LAG=<ms>` like `installPausedClock` | yes | Lets the race be reproduced on demand; unset means no change | Delete the knob lines |
| A-3 | Forced-lag proof uses 50 ms | yes | Exceeds Playwright's round trip with margin | Use 20 ms |

## What was built
Test-only, 8 added lines in `e2e/last-config.spec.ts`. Nothing under `src/` changed.
- Imports `flush` and `delayMessageChannels` from `./support/paused-clock`.
- `reloadWithLast` calls `flush(page)` before `seedMeta`, so the loaded page's read finishes against the old store.
- `launch()` adds the `TLH_E2E_MC_LAG` init script when the variable is set (never set in `npm run e2e` or CI).
- A comment at `toHaveLength(1)` explains why exactly one error is correct. The assertion is unchanged.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..04 | ACs for the stabilised test | Judge round 1 | PASS (4/4) | judge/verdict-1.json |
- The judge reproduced the race with its own journey: 2 errors without the flush, exactly 1 with it.
- Gates: one run. Branch CI 49068960464 and Visual 49068960500 are green at 08fb5fc6.
- Judge round 1 passed with no failed items.

## Review
No blocking findings. Security review skipped (test-only).

### Non-blocking review notes (deliberately not fixed)
- Code review: 1 NIT (recorded in the review JSON).
- Judge J-1-01 (LOW): already appended to the task notes.

## How to try it
- `npx playwright test e2e/last-config.spec.ts --project=webkit --repeat-each=20`
- Reproduce the race: `TLH_E2E_MC_LAG=50 npx playwright test e2e/last-config.spec.ts --project=webkit` (remove the `flush` to see 2 errors).

## Run metrics
Questions 0 (Q-1 auto-accepted) · assumptions 3 logged · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 8.

## Known limitations and follow-ups
None. This story is labelled follow-up, so it creates no further follow-ups.

## Lessons for the factory (proposals — not applied)
None. The run went smoothly.
