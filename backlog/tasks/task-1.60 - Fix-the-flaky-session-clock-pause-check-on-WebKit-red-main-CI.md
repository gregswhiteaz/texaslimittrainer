---
id: TASK-1.60
title: Fix the flaky session-clock pause check on WebKit (red main CI)
status: Done
assignee:
  - '@claude'
created_date: '2026-12-02T17:23:00Z'
updated_date: '2026-12-02T18:34:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies: []
documentation:
  - doc-283
parent_task_id: TASK-1
priority: high
ordinal: 291000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Main CI run 46930793036 (commit da487be5) failed in e2e/session-clock.spec.ts:183 'a 1-hour pause is left out of the time and the pace' on WebKit: 'clock never read Played 30:00 · 100 hands/hr after 1000 ms fake / 96 ms real' from runUntil via expectClockWithinTick (:91). It also failed once on the TASK-13.8 branch (rerun passed). Likely the same real-time vs fake-clock race TASK-1.59 fixed for slicesUntil but left out of scope for runUntil (doc-272 'Not doing'). Reproduce first, then make the check reliable without weakening any assertion.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the 1-hour pause scenario, When e2e/session-clock.spec.ts runs under forced lag (delayed worker replies / slow runner), Then it reproduces the CI failure before the fix and passes after it, in Chromium and WebKit
- [x] #2 Given the fix, When the cause is in the test harness, Then the harness is fixed (e.g. runUntil settles like slicesUntil) so real time cannot leak into the check, with no assertion removed or loosened; when it is a product bug, Then a failing test reproduces it first
- [x] #3 Given the fix, When e2e/session-clock.spec.ts runs 30 times in a row (repeat-each, --workers 1) in each browser, Then it passes every time, and the full e2e suite stays green
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. paused-clock.ts: flush(page) = 3 MessageChannel hops (no fake time)
2. runUntilMyTurn flushes before returning (Q-1); runUntil flushes and re-checks once at its bound before throwing (Q-2)
3. delayMessageChannels(ms) + opt-in TLH_E2E_MC_LAG to run locked specs under forced lag
4. e2e/paused-clock-turn.spec.ts (SPEC-01..04), red before the fix under lag
5. Judge: 30x repeat-each session-clock per browser, full e2e, locked session-clock under TLH_E2E_MC_LAG

Full spec: doit/TASK-1.60/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build BLOCKED on SPEC-03 (single-message form cannot be red before the fix); resolved as recorded deviation Q-3 (auto-accepted): two-hop form, measured red 10/10 before and green after.

Build: flush(page) in runUntilMyTurn and at runUntil's bound; delayMessageChannels + TLH_E2E_MC_LAG; new e2e/paused-clock-turn.spec.ts red under lag before the fix; locked session-clock 1-hour pause red under lag before, 10/10 green after; full e2e 864 pass; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Fixed the flaky session-clock pause check (main CI run 46930793036, WebKit). Cause was a test-harness race: runUntilMyTurn returned before React re-armed the clock's 1 s interval, so a long runFor skipped the tick. Fix is test-only (no src/ change): new flush(page) (3 MessageChannel hops) called by runUntilMyTurn and at runUntil's bound; delayMessageChannels plus opt-in TLH_E2E_MC_LAG to reproduce. Verified: locked test failed under lag before the fix, 10/10 after, 180/180 per browser at 30x, full e2e 864 passed, review 1 round no blockers, judge round 1 PASS 6/6. Assumptions to review: A-1..A-5 and Q-3 (SPEC-03 uses the two-hop form, since the single-message form could not fail before the fix); Q-1/Q-2 change timing for 38/68 locked specs (full e2e green). Remaining: NIT that the interval spy records any 1000 ms interval. No follow-up tasks.
<!-- SECTION:FINAL_SUMMARY:END -->
