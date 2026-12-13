File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-15.4 - Make-the-check-panel-accessible-and-non-blocking.md

Task TASK-15.4 - Announce the check panel and respect reduced motion
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 10000
Created: 2026-12-12 17:45 (UTC)
Updated: 2026-12-12 17:49 (UTC)
Labels: dream-tlh-fixes-and-prefs
Milestone: m-4
Parent: TASK-15 - Fold preflop and get feedback
References: dreams/tlh-fixes-and-prefs/requirements.md
Documentation: doc-287, doc-288

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 1 total):
└─ TASK-15.1 - Show the check panel after a Correct lone preflop fold [completed]

Dependents (1 direct, 1 total):
└─ TASK-15 - Fold preflop and get feedback [To Do]

Description:
--------------------------------------------------
As a player using a screen reader or reduced motion, I want the check panel to be announced politely without animating, so that I get the same feedback without interruption or discomfort.

When the check panel appears, a polite live region announces 'Correct fold'. With the OS reduce-motion setting on, it appears and disappears with no fade or scale animation. Non-blocking/no-focus behaviour (REQ-103.5) already ships with E02-S01.

## Requirements covered
- REQ-103 (Must): Check panel after a correct lone preflop fold — When the user makes a lone preflop fold that is graded Correct, TLH Trainer shall show the check panel centred over the table for 1.0 s, starting at the moment of the fold.

Covers: REQ-103

Plan key: E02-S03 · Dream: tlh-fixes-and-prefs

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a screen reader, When the check panel appears, Then "Correct fold" is announced through a polite live region [REQ-103.6]
- [ ] #2 Given the reduce-motion setting is on, When the check panel appears and disappears, Then no fade or scale animation runs [REQ-103.7]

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

