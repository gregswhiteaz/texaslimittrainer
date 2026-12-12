---
id: TASK-15.3
title: Apply the check panel rule in every mode, after a hint and on Leave table
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-12T23:29:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-4
dependencies:
  - TASK-15.1
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
parent_task_id: TASK-15
priority: high
type: feature
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want the check panel to follow the same fold rule in every game situation, so that the feedback is predictable whatever mode I play.

Same behaviour in cash games and Sit & Go, at Rapid and Realistic speed. A Correct lone preflop fold after viewing a hint still shows the panel. A fold forced by Leave table (original REQ-004.8) is not a decision and shows no panel.

## Requirements covered
- REQ-103 (Must): Check panel after a correct lone preflop fold — When the user makes a lone preflop fold that is graded Correct, TLH Trainer shall show the check panel centred over the table for 1.0 s, starting at the moment of the fold.

Covers: REQ-103

Plan key: E02-S04 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given a Correct lone preflop fold, When it is made in a cash game and in a Sit & Go, each at Rapid and at Realistic speed, Then in all four cases the check panel appears before the bots finish the hand and disappears 1.0 s (+/-0.1 s) later [REQ-103.8]
- [ ] #2 Given the user viewed a hint before acting, When the user makes a Correct lone preflop fold, Then the check panel is shown [REQ-103.9]
- [ ] #3 Given it is the user's turn preflop, When the user chooses Leave table and the hand is folded for them, Then no check panel is shown [REQ-103.10]
- [ ] #4 Given the check panel rule from TASK-15.1, When onDecisionGraded arrives for a hand number that is no longer on screen, Then no check panel is shown (pins the stale-hand guard in Table.tsx)
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [ ] #5 No new network requests beyond the app's own files [REQ-102.8]
- [ ] #6 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [ ] #7 CI workflow is green on the story's branch
- [ ] #8 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. One parameterised e2e journey: cash/SnG x Rapid/Realistic (Correct fold, hinted fold, Leave table)
2. Acceptance tests: hinted fold still Correct + panel; Leave-table fold requests no grade
3. Stale-hand guard component test (fails if the guard is removed)
4. Docs paragraph in docs/ui/review.md

Full spec: doit/TASK-15.3/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-15.1 follow-up (A-7 stale-hand guard untested)
<!-- SECTION:NOTES:END -->
