---
id: TASK-15.2
title: Open the Hand Review after a wrong lone preflop fold
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-12T19:09:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-3
dependencies: []
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
parent_task_id: TASK-15
priority: high
type: feature
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want the Hand Review held open when my lone preflop fold was a mistake, so that a costly preflop fold never passes unnoticed.

Amends original REQ-043.11/.12 and REQ-024.3: the review is skipped only after a Correct lone preflop fold. When a lone preflop fold is graded Minor error or Major error, the Hand Review panel opens when the hand ends (even with 'Open the Hand Review panel after every hand' off), with one entry showing the fold's grade, advice and explanation; the next hand waits for Deal next hand (original REQ-024.2) with no auto-deal timer; no check panel and no grade summary badge. Error rates and leak statistics are recorded exactly as in v1.0.0 (verify against expected values captured once from v1.0.0 into a fixture). A Minor lone fold example: six-max, folded to the user in the small blind with pocket twos (chart cell R*/C, borderline, so a fold grades Minor via preflop-borderline). Same in cash games and Sit & Go, Rapid and Realistic.

## Requirements covered
- REQ-104 (Must): Review opens after a wrong lone preflop fold — When the user makes a lone preflop fold that is graded Minor error or Major error, TLH Trainer shall open the Hand Review panel when the hand ends and shall wait for Deal next hand, whatever the auto-open review setting.

Covers: REQ-104

## Notes
Rule change lives in opensReview / afterHandReview (src/table/review.ts); they need the fold's grade, so the decision may move to when grades are known (onHandGraded in Table.tsx). Update the REQ-043.12 doc comment.

Plan key: E02-S02 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given a seeded hand where the user folds pocket aces preflop as the only decision, When the hand ends, Then the Hand Review panel is open with one entry for the fold showing grade Major error, its advice and its explanation [REQ-104.1]
- [ ] #2 Given auto-open review is off and a seeded six-max hand where play is folded to the user in the small blind holding pocket twos (chart: borderline raise, call acceptable), When the user folds as the only decision and the hand ends, Then the Hand Review panel opens with one entry for the fold showing grade Minor error, its advice and its explanation [REQ-104.2, REQ-104.1]
- [ ] #3 Given the review opened after a wrong lone preflop fold, When 5 s pass without input, Then no new hand is dealt, and When the user chooses Deal next hand, Then the next hand is dealt [REQ-104.3]
- [ ] #4 Given a lone preflop fold graded Minor error or Major error, When the fold is made and the hand ends, Then no check panel is shown [REQ-104.4]
- [ ] #5 Given a Correct lone preflop fold with auto-open review on or off, When the hand ends, Then the Hand Review panel does not open and the next hand auto-deals [REQ-104.5]
- [ ] #6 Given auto-open review is off, When a hand ends after a Correct lone preflop fold or after a wrong lone preflop fold, Then no grade summary badge is shown [REQ-104.6]
- [ ] #7 Given a scripted seeded session that includes a Minor and a Major lone preflop fold, When the Session Report is opened, Then its error counts, error rates and leak statistics equal the expected values recorded in a test fixture from v1.0.0 for the same script [REQ-104.7]
- [ ] #8 Given a wrong lone preflop fold, When it is played in a cash game and in a Sit & Go, each at Rapid and at Realistic speed, Then the Hand Review opens and waits for Deal next hand in all four cases [REQ-104.8]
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
1. Pure rule afterGradedLoneFold / isLonePreflopFold (review.ts unchanged for locked tests)
2. Table: foldWait hold state until the lone fold's grade lands; Minor/Major opens the review regardless of auto-open, Correct deals on the usual 1.5 s
3. AC#7 stats fixture captured at 6168bccf + scripted session test
4. One parameterised e2e journey (4 cases); narrow e2e/offline.spec.ts lone-fold assertion

Full spec: doit/TASK-15.2/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build blocked-1: wrong lone fold (hand 5 of pinned words) now waits for Deal next hand, which broke e2e/save-failed:81 via the shared advanceToHand helper. Autopilot approved a recorded deviation: advanceToHand clicks Deal next hand when shown (no locked test edits).
<!-- SECTION:NOTES:END -->
