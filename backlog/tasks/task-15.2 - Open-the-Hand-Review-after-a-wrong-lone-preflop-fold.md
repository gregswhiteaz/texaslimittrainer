---
id: TASK-15.2
title: Open the Hand Review after a wrong lone preflop fold
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-15T20:12:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-3
dependencies: []
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
  - doc-292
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
- [x] #1 Given a seeded hand where the user folds pocket aces preflop as the only decision, When the hand ends, Then the Hand Review panel is open with one entry for the fold showing grade Major error, its advice and its explanation [REQ-104.1]
- [x] #2 Given auto-open review is off and a seeded six-max hand where play is folded to the user in the small blind holding pocket twos (chart: borderline raise, call acceptable), When the user folds as the only decision and the hand ends, Then the Hand Review panel opens with one entry for the fold showing grade Minor error, its advice and its explanation [REQ-104.2, REQ-104.1]
- [x] #3 Given the review opened after a wrong lone preflop fold, When 5 s pass without input, Then no new hand is dealt, and When the user chooses Deal next hand, Then the next hand is dealt [REQ-104.3]
- [x] #4 Given a lone preflop fold graded Minor error or Major error, When the fold is made and the hand ends, Then no check panel is shown [REQ-104.4]
- [x] #5 Given a Correct lone preflop fold with auto-open review on or off, When the hand ends, Then the Hand Review panel does not open and the next hand auto-deals [REQ-104.5]
- [x] #6 Given auto-open review is off, When a hand ends after a Correct lone preflop fold or after a wrong lone preflop fold, Then no grade summary badge is shown [REQ-104.6]
- [x] #7 Given a scripted seeded session that includes a Minor and a Major lone preflop fold, When the Session Report is opened, Then its error counts, error rates and leak statistics equal the expected values recorded in a test fixture from v1.0.0 for the same script [REQ-104.7]
- [x] #8 Given a wrong lone preflop fold, When it is played in a cash game and in a Sit & Go, each at Rapid and at Realistic speed, Then the Hand Review opens and waits for Deal next hand in all four cases [REQ-104.8]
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
1. Pure rule afterGradedLoneFold / isLonePreflopFold (review.ts unchanged for locked tests)
2. Table: foldWait hold state until the lone fold's grade lands; Minor/Major opens the review regardless of auto-open, Correct deals on the usual 1.5 s
3. AC#7 stats fixture captured at 6168bccf + scripted session test
4. One parameterised e2e journey (4 cases); narrow e2e/offline.spec.ts lone-fold assertion

Full spec: doit/TASK-15.2/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build blocked-1: wrong lone fold (hand 5 of pinned words) now waits for Deal next hand, which broke e2e/save-failed:81 via the shared advanceToHand helper. Autopilot approved a recorded deviation: advanceToHand clicks Deal next hand when shown (no locked test edits).

Build: afterGradedLoneFold rule + foldWait hold in Table; v1.0.0 stats fixture; 4-case e2e journey; advanceToHand deviation; gate PASS

Follow-ups: TASK-15.6 created (advanceToHand click opt-in, judge J-1-01: a test that could no longer fail).

e2e/review.spec.ts unlocked by TASK-17.1 Q-8 (autopilot): re-point the hand-1 review scenario so it keeps its Fold/Minor/Major/Major claim after the balanced bluff share change; no assertion removed or loosened.

e2e/review.spec.ts unlocked by TASK-17.2 (autopilot): re-pin for the river balanced bluff share; no assertion removed or loosened.

tests/table/lone-fold-stats.acceptance.test.ts unlocked by TASK-16.4 Q-2 (autopilot): re-pin for the TAG semi-bluff; independent oracle/values, no assertion removed or loosened.

TASK-16.8 Q-2 (auto-accepted, after user-approved Q-1): unlocked a locked test owned here so TASK-16.8 can re-pin its expected values for the Maniac's new bluff rules; no assertion removed.

TASK-16.8 Q-3 (auto-accepted): unlocked a locked e2e spec owned here so TASK-16.8 can re-pin seeded Maniac (Cal) results changed by the approved Maniac bluffs; no assertion removed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A Minor or Major lone preflop fold now opens the Hand Review with one entry (grade, advice, explanation) even with auto-open off. The next hand waits for Deal next hand, with no check panel and no badge. A Correct lone fold is unchanged. The change is in src/table/review.ts (isLonePreflopFold, afterGradedLoneFold) and a foldWait hold in src/ui/table/Table.tsx. Verified: npm test 2060 passed, npm run e2e 879 passed with 0 failed, lint and typecheck clean, the AC#7 stats match the v1.0.0 fixture (captured at 6168bccf), and the judge passed all 12 items. Please review assumptions A-1 to A-7 in doc-292, especially A-1 (the v1.0.0 commit) and A-4 (one narrowed assertion in e2e/offline.spec.ts). Deviation: the shared helper advanceToHand now clicks Deal next hand (blocked-1), which could mask an unexpected hold in other journeys (J-1-01). Follow-up: make that click opt-in.
<!-- SECTION:FINAL_SUMMARY:END -->
