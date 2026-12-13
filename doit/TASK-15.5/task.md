File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-15.5 - Pause-the-check-panel-while-the-Settings-overlay-is-open.md

Task TASK-15.5 - Pause the check panel while the Settings overlay is open
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 8000
Created: 2026-12-12 17:49 (UTC)
Labels: dream-tlh-fixes-and-prefs
Milestone: m-4
Parent: TASK-15 - Fold preflop and get feedback
References: dreams/tlh-fixes-and-prefs/requirements.md
Documentation: doc-287, doc-288, doc-289

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 1 total):
└─ TASK-15.1 - Show the check panel after a Correct lone preflop fold [completed]

Dependents (1 direct, 1 total):
└─ TASK-15 - Fold preflop and get feedback [To Do]

Description:
--------------------------------------------------
As a player, I want the check panel's timer to pause while I am in Settings, so that I still see the full 1.0 s of feedback after closing Settings.

While the Settings overlay is open, the check panel's 1.0 s timer is paused with the rest of play (original REQ-050.8) and resumes with its remaining time when the overlay closes; the remaining time is 1.0 s minus the time already shown.

## Requirements covered
- REQ-103 (Must): Check panel after a correct lone preflop fold — When the user makes a lone preflop fold that is graded Correct, TLH Trainer shall show the check panel centred over the table for 1.0 s, starting at the moment of the fold.

Covers: REQ-103

Plan key: E02-S05 · Dream: tlh-fixes-and-prefs

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the check panel has been visible for 0.4 s, When the Settings overlay is opened for 3 s and then closed, Then the panel stays visible while the overlay is open and disappears 0.6 s (+/-0.1 s) after the overlay closes [REQ-103.12]
- [ ] #2 Given the Settings overlay was opened and closed while the check panel was visible, When the panel disappears, Then the next hand is dealt 1.5 s after the result counting only time outside the overlay, and never while the panel is visible [REQ-103.12, REQ-103.4]

Definition of Done:
--------------------------------------------------
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [ ] #5 No new network requests beyond the app's own files [REQ-102.8]
- [ ] #6 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [ ] #7 CI workflow is green on the story's branch
- [ ] #8 Story documentation is written and published to Backlog.md

