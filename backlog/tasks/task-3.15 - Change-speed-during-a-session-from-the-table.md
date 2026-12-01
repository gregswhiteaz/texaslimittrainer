---
id: TASK-3.15
title: Change speed during a session from the table
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T17:54:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.18
  - TASK-3.10
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-218
parent_task_id: TASK-3
priority: medium
type: feature
ordinal: 122000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to switch the bot pace from the Table screen, so that I can slow down to study a tricky spot or speed up for volume without leaving the session.

The Table screen has a speed control showing the current speed. A change takes effect from the next bot action and is stored with the session state.

## Requirements covered
- REQ-011 (Should): Speed choice — The Game Config screen shall let the user choose Rapid or Realistic speed, defaulting to the speed set in Settings.

Covers: REQ-011

Plan key: E03-S14 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a session at Rapid, When the user switches to Realistic from the Table screen during a hand, Then the next bot action waits between 0.8 s and 3.0 s [REQ-011.3]
- [x] #2 Given a session at Realistic, When the user switches to Rapid, Then the next bot action is displayed within 300 ms of the previous action [REQ-011.3]
- [x] #3 Given the user changed the speed during the session, When the session is saved after the hand, Then the stored session holds the new speed [REQ-011.3]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #3 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #4 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #5 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #6 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #7 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #8 No new network requests beyond the app's own files [REQ-058.1]
- [x] #9 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #10 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #11 Story documentation is written and published to Backlog.md
- [x] #12 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Pure withSpeed(table, speed) in session.ts; useTableSession returns setSpeed (pending bot wait restarts at the new speed)
2. Table header 'Speed' radio group (Rapid/Realistic) before Home and Leave table, disabled while leaving; SPEED_LABELS shared in src/ui/speed-labels.ts
3. Speed saved with the session at the next hand write (config.speed = current speed)
4. Unit + render + paused-clock Playwright (switch mid-hand both ways, stored speed); 2 TASK-3.1 locked-test edits (Q-2)

Full spec: doit/TASK-3.15/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Q-2: unlocked 2 TASK-3.1 locked tests; noted on owner.

Build: Table Speed radio group + withSpeed/setSpeed, speed saved at next hand write; recorded deviation: .table-header-actions now wraps for narrow screens; 3 mutation checks fail as expected; full e2e 487 pass; gate PASS

Follow-ups: none above the value bar (doc-218).

Locked test tests/ui/table.acceptance.test.tsx amended by TASK-3.17 Q-3 (bot seat stats buttons counted / names allowed; exact counts kept, no checks dropped); unlocked under TASK-3.15 with reason logged.

Locked test tests/ui/table.acceptance.test.tsx amended by TASK-4.3 D-3 (action-log Collapse/Expand toggle counted / allowed; exact counts kept, no checks dropped); unlocked under TASK-3.15 with reason logged — relock after TASK-4.3 merges.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a Speed radio group (Rapid/Realistic) to the Table header. A change rewrites table.config.speed, so the next bot action uses the new pace (a pending wait restarts at the new speed, same seeded decision) and the session saved after the hand stores it. Verified: npm test 1665 pass, full e2e 487 pass (Chromium+WebKit), 10k playtest 0 violations, CI green on 767c8385, judge PASS 11/11. Review: assumptions A-1..A-5 and autopilot Q-1 (radio group before Home/Leave) and Q-2 (two locked TASK-3.1 test edits) in doc; header actions wrap on narrow screens. Risks: speed change between hands saved only at next hand end; 320 px board overflow pre-existing (not tracked).
<!-- SECTION:FINAL_SUMMARY:END -->
