---
id: TASK-15.1
title: Show the check panel after a Correct lone preflop fold
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-12T18:37:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-3
dependencies: []
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
  - doc-291
parent_task_id: TASK-15
priority: high
type: feature
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see a green check the moment I make a Correct preflop fold, so that I know my fast fold was right without slowing play.

A lone preflop fold is a hand whose user's first and only decision was Fold, made preflop. Today opensReview / afterHandReview (src/table/review.ts) return 'none' for it, so nothing is shown. When that fold is graded Correct, show the check panel: square (equal width and height), rounded corners, black background, green check centred in it, centred horizontally and vertically over the table. It appears at the moment of the fold (before bots finish the hand), within 100 ms of the Fold click or key press, stays 1.0 s (+/-0.1 s), then disappears. The next hand is never dealt while it is visible; otherwise the auto-deal stays 1.5 s after the result (original REQ-024.3). The panel never takes keyboard focus and never blocks clicks or taps on the controls beneath it (it ships non-blocking from M1). Any other decision pattern (call-then-fold, raise, postflop fold) shows no panel. The 200-hand Rapid throughput check must still pass.

## Requirements covered
- REQ-103 (Must): Check panel after a correct lone preflop fold — When the user makes a lone preflop fold that is graded Correct, TLH Trainer shall show the check panel centred over the table for 1.0 s, starting at the moment of the fold.
- REQ-105 (Should): Practice speed is kept — TLH Trainer shall keep at least 200 hands per hour playable at Rapid speed with the fold feedback in place.

Covers: REQ-103, REQ-105

## Notes
Verify assumption A-1 early: Table.tsx receives grades via onHandGraded after onHandComplete, so the fold's grade may need to be computed synchronously at fold time (gradeDecision/gradeView in src/advice/grade.ts) to meet the 100 ms target. Panel timer likely belongs with useTableMotion / the auto-deal timer in useTableSession.

Plan key: E02-S01 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a seeded hand where the user is dealt 7-2 offsuit, When the user folds preflop as the first decision and the fold is graded Correct, Then the check panel is visible before the bots finish the hand [REQ-103.1]
- [x] #2 Given a Correct lone preflop fold, When the user presses Fold by click or by key, Then the check panel is visible within 100 ms of the input [REQ-103.13]
- [x] #3 Given the check panel is shown, When it is measured, Then its width equals its height, it has rounded corners, a black background and a green check mark centred in it, and it is centred horizontally and vertically over the table [REQ-103.2]
- [x] #4 Given the check panel appeared, When 1.0 s (+/-0.1 s) has passed, Then it is no longer visible [REQ-103.3]
- [x] #5 Given a Correct lone preflop fold, When the hand result is shown, Then the next hand is dealt 1.5 s after the result and never while the check panel is visible [REQ-103.4]
- [x] #6 Given seeded hands where the user calls preflop and later folds, folds only on the flop, or raises preflop, When each hand ends, Then no check panel is shown [REQ-103.11]
- [x] #7 Given focus is on a table control, When the check panel appears, Then focus stays on that control and the panel is not in the tab order [REQ-103.5]
- [x] #8 Given the check panel is visible over a table control, When the user clicks or taps that control, Then the control receives the click or tap [REQ-103.5]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 The opt-in 200-hand Rapid throughput check (original REQ-024.6: scripted user folds every hand, auto-open off, every fold graded Correct) in `npm run test:slow` completes in under 60 minutes with the check panel in place [REQ-105.1]
- [x] #2 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [x] #4 Coverage thresholds from the original baseline still hold
- [x] #5 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [x] #6 No new network requests beyond the app's own files [REQ-102.8]
- [x] #7 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [x] #8 CI workflow is green on the story's branch
- [x] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Surface the advice worker's grade per decision (requestNewGrades onGraded -> useTableSession onDecisionGraded)
2. Pure rule showsCheckPanel(index, entry): first decision, preflop, fold, Correct
3. CheckPanel component: 120 px square, black, green check, pointer-events none, not focusable, 1.0 s
4. Table wires the panel; deal timing unchanged (1.0 s < 1.5 s auto-deal)
5. Unit + component tests, one e2e journey (seeded 7-2 offsuit), axe via the shared helper
6. Opt-in 200-hand Rapid check under npm run e2e:slow

Full spec: doit/TASK-15.1/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: worker grade surfaced per decision (onDecisionGraded), showsCheckPanel rule, CheckPanel 120 px / 1.0 s, one e2e journey; gate PASS

Follow-ups: AC added to TASK-15.3 (stale-hand guard test).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Showed a green-check panel (120x120, black, rounded) centred on the felt for 1.0 s after a Correct lone preflop fold, using the advice worker's grade surfaced per decision via a new onGraded/onDecisionGraded hook. The next deal is never delayed. The panel is aria-hidden, unfocusable and pointer-events none. Verified: judge PASS on 14/14 SPEC items; npm test 2057 passed; e2e 871 passed; 200-hand Rapid check passed (about 1,900 hands/h); lint and typecheck clean; code review had no blocking findings. Assumptions to review: A-1..A-8 (felt-centred, timer from grade arrival, 120px/#34c759 styling auto-accepted Q-2). Risk/follow-up: the A-7 stale-hand guard in Table.tsx is untested (MINOR).
<!-- SECTION:FINAL_SUMMARY:END -->
