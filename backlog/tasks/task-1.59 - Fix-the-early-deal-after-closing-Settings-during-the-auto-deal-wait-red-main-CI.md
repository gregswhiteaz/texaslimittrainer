---
id: TASK-1.59
title: >-
  Fix the early deal after closing Settings during the auto-deal wait (red main
  CI)
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T00:20:00Z'
updated_date: '2026-12-02T02:48:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies: []
documentation:
  - doc-272
parent_task_id: TASK-1
priority: high
ordinal: 288000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Main CI run 46776932585 (commit c82065cc) failed in e2e/settings-overlay.spec.ts:337 (Chromium): 950 ms after closing Settings that was opened 0.5 s into the auto-deal wait, the header already showed Hand #2 instead of Hand #1. The same test failed once on WebKit on the TASK-5.12 branch (rerun passed). Either the remaining auto-deal wait is sometimes shorter than 1.0 s after the overlay closes (product bug), or the test's fake-clock slicing lets real time leak in (test bug). Find the cause with a reproduction first, then fix it without weakening any assertion.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given Settings is opened 0.5 s into the 1.5 s auto-deal wait and closed after 10 s, When 0.95 s of fake time passes, Then the next hand has not been dealt, and it is dealt by 1.05 s — in both Chromium and WebKit
- [x] #2 Given the cause is found, When it is a product timer bug, Then a failing unit or acceptance test reproduces it before the fix; when it is a test-harness timing issue, Then the harness is fixed so real time cannot advance the deal, with no assertion removed or loosened
- [x] #3 Given the fix, When e2e/settings-overlay.spec.ts runs 30 times in a row (repeat-each) in each browser, Then it passes every time
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add a passive worker-request counter to installPausedClock
2. slicesUntil settles (no outstanding worker request + 3 MessageChannel hops, 2 s cap) before each check
3. Self-test e2e/paused-clock-helper.spec.ts forcing the race (red first), no-hang and terminate cases
4. Full e2e green in Chromium and WebKit; 30x repeat-each judge check

Full spec: doit/TASK-1.59/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: slicesUntil settles on in-flight advice-worker requests + 3 MessageChannel hops (2 s cap) before each check; self-test e2e/paused-clock-helper.spec.ts red before fix in both browsers; full e2e 775 pass; gate PASS (build #3; #2 failed on unrelated heavy unit-test timeouts under load)

Judge r1 FAIL J-1-01 (setup race in own self-test, WebKit CI 46786801683). Unlocked e2e/paused-clock-helper.spec.ts under TASK-1.59 for a setup-only wait (no assertion change).

Locked test(s) unlocked for TASK-12.4 D-7 (Q-4..Q-8, auto-accepted): Reset all data button/dialog re-pins, no assertion removed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Fixed the red main CI (run 46776932585, settings-overlay.spec.ts:337). Root cause was a test-harness race, not a product bug: a real-time advice-worker reply could land between a slicesUntil check and the next fake-clock slice, so the test opened Settings 550 ms into the wait. slicesUntil now settles on in-flight worker requests first (test-only, no src/ change; 3 files, 236 lines vs budget 2/180). Verified: full e2e 779 passed in both browsers, 30x repeats green, 3 review rounds, judge round 2 passed all 6 items (round 1 failed on a setup race in the new self-test, fixed by a setup-only edit to the task's locked test). Please review assumptions A-1 to A-5 and auto-accepted Q-1 to Q-4 (about 24 locked specs now run with the counter). Risks: same latent race may exist for other runUntil users; a MINOR and a NIT carried over, not tracked.
<!-- SECTION:FINAL_SUMMARY:END -->
