File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-1.59 - Fix-the-early-deal-after-closing-Settings-during-the-auto-deal-wait-red-main-CI.md

Task TASK-1.59 - Fix the early deal after closing Settings during the auto-deal wait (red main CI)
==================================================

Status: ○ To Do
Priority: High
Ordinal: 288000
Created: 2026-12-02 00:20 (UTC)
Labels: follow-up, dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-1 - Prove the game headlessly

Description:
--------------------------------------------------
Main CI run 46776932585 (commit c82065cc) failed in e2e/settings-overlay.spec.ts:337 (Chromium): 950 ms after closing Settings that was opened 0.5 s into the auto-deal wait, the header already showed Hand #2 instead of Hand #1. The same test failed once on WebKit on the TASK-5.12 branch (rerun passed). Either the remaining auto-deal wait is sometimes shorter than 1.0 s after the overlay closes (product bug), or the test's fake-clock slicing lets real time leak in (test bug). Find the cause with a reproduction first, then fix it without weakening any assertion.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given Settings is opened 0.5 s into the 1.5 s auto-deal wait and closed after 10 s, When 0.95 s of fake time passes, Then the next hand has not been dealt, and it is dealt by 1.05 s — in both Chromium and WebKit
- [ ] #2 Given the cause is found, When it is a product timer bug, Then a failing unit or acceptance test reproduces it before the fix; when it is a test-harness timing issue, Then the harness is fixed so real time cannot advance the deal, with no assertion removed or loosened
- [ ] #3 Given the fix, When e2e/settings-overlay.spec.ts runs 30 times in a row (repeat-each) in each browser, Then it passes every time

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

