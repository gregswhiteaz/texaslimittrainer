---
id: TASK-15.5
title: Pause the check panel while the Settings overlay is open
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:49:00Z'
updated_date: '2026-12-13T01:51:00Z'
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
  - doc-289
  - doc-300
parent_task_id: TASK-15
priority: high
type: feature
ordinal: 8000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want the check panel's timer to pause while I am in Settings, so that I still see the full 1.0 s of feedback after closing Settings.

While the Settings overlay is open, the check panel's 1.0 s timer is paused with the rest of play (original REQ-050.8) and resumes with its remaining time when the overlay closes; the remaining time is 1.0 s minus the time already shown.

## Requirements covered
- REQ-103 (Must): Check panel after a correct lone preflop fold — When the user makes a lone preflop fold that is graded Correct, TLH Trainer shall show the check panel centred over the table for 1.0 s, starting at the moment of the fold.

Covers: REQ-103

Plan key: E02-S05 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the check panel has been visible for 0.4 s, When the Settings overlay is opened for 3 s and then closed, Then the panel stays visible while the overlay is open and disappears 0.6 s (+/-0.1 s) after the overlay closes [REQ-103.12]
- [x] #2 Given the Settings overlay was opened and closed while the check panel was visible, When the panel disappears, Then the next hand is dealt 1.5 s after the result counting only time outside the overlay, and never while the panel is visible [REQ-103.12, REQ-103.4]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [x] #3 Coverage thresholds from the original baseline still hold
- [x] #4 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [x] #5 No new network requests beyond the app's own files [REQ-102.8]
- [x] #6 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [x] #7 CI workflow is green on the story's branch
- [x] #8 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. useCheckPanel(paused=false, now): hold remaining time while Settings is open (holdWait), resume on close
2. Table passes settingsOpen
3. Fake-timer component test; one e2e journey (paused clock): 0.4 s + 3 s Settings, then hidden 0.6 s after close; deal 1.5 s outside the overlay; axe

Full spec: doit/TASK-15.5/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: useCheckPanel pauses on settingsOpen and keeps the remaining time (holdWait); gate PASS

Follow-ups: none.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Check panel now pauses while Settings is open: useCheckPanel(paused, now) keeps the time left and hides the panel after exactly that remainder on close; Table passes settingsOpen. Auto-deal already paused for Settings (TASK-12.3), verified only. Verified: judge PASS 7/7, npm test 2095 passed, e2e 899 passed, branch CI green at dbb68dc2. Assumptions A-1..A-4 to review (A-2: only Settings pauses the panel, not hidden tab or prompts). One NIT in review, no follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
