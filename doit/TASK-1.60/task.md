File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-1.60 - Fix-the-flaky-session-clock-pause-check-on-WebKit-red-main-CI.md

Task TASK-1.60 - Fix the flaky session-clock pause check on WebKit (red main CI)
==================================================

Status: ○ To Do
Priority: High
Ordinal: 291000
Created: 2026-12-02 17:23 (UTC)
Labels: follow-up, dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-1 - Prove the game headlessly

Description:
--------------------------------------------------
Main CI run 46930793036 (commit da487be5) failed in e2e/session-clock.spec.ts:183 'a 1-hour pause is left out of the time and the pace' on WebKit: 'clock never read Played 30:00 · 100 hands/hr after 1000 ms fake / 96 ms real' from runUntil via expectClockWithinTick (:91). It also failed once on the TASK-13.8 branch (rerun passed). Likely the same real-time vs fake-clock race TASK-1.59 fixed for slicesUntil but left out of scope for runUntil (doc-272 'Not doing'). Reproduce first, then make the check reliable without weakening any assertion.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the 1-hour pause scenario, When e2e/session-clock.spec.ts runs under forced lag (delayed worker replies / slow runner), Then it reproduces the CI failure before the fix and passes after it, in Chromium and WebKit
- [ ] #2 Given the fix, When the cause is in the test harness, Then the harness is fixed (e.g. runUntil settles like slicesUntil) so real time cannot leak into the check, with no assertion removed or loosened; when it is a product bug, Then a failing test reproduces it first
- [ ] #3 Given the fix, When e2e/session-clock.spec.ts runs 30 times in a row (repeat-each, --workers 1) in each browser, Then it passes every time, and the full e2e suite stays green

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

