---
id: TASK-5.9
title: See my last sit-and-go's finishing position in the Home snapshot
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-11-30T07:43:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-5.7
  - TASK-2.16
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-235
parent_task_id: TASK-5
priority: medium
type: feature
ordinal: 154000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the Home snapshot to show my finishing position when my last session was a sit-and-go, so that I see my tournament result at a glance.

Extends the Home snapshot (E02-S16). When the most recently ended session was a sit-and-go, the snapshot shows the finishing position out of the starting players (e.g. '3rd of 6') instead of stake and BB/100; game type, table size, hands played, Major errors per 100 hands, top leak and the report link stay as for cash.

## Requirements covered
- REQ-003 (Could): Last-session snapshot and first-use state on Home — While at least one session has ended, the Home screen shall show a snapshot of the most recent ended session; while none has ended, it shall show a first-use message instead.

Covers: REQ-003

Plan key: E05-S08 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the most recently ended session is a 6-player sit-and-go of 47 hands in which the user finished 3rd, When Home is shown, Then the snapshot shows 'Sit-and-go', '6 players', '47' and '3rd of 6' and shows no stake and no BB/100 [REQ-003.5]
- [x] #2 Given that snapshot, When its values are compared with the session's stored report, Then the finishing position, hands played, Major errors per 100 hands and top leak are equal [REQ-003.5]
- [x] #3 Given a sit-and-go ended and a later cash session ended, When Home is shown, Then the snapshot shows the cash session's stake and BB/100 and no finishing position [REQ-003.5]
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
1. homeSnapshot adds a 'Result' tile for a sit-and-go (value from reportView's finish tile), in BB/100's place
2. Unit + render acceptance tests; e2e Home snapshot after a sit-and-go (Chromium + WebKit, axe, overflow)

Full spec: doit/TASK-5.9/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: Home snapshot adds a 'Result' tile (finishing position from reportView) for a sit-and-go; gate PASS

Follow-up: TASK-5.12 (finished sit-and-go left before its report opened is never ended/reported).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Home's Last session panel now shows a sit-and-go's finishing position as a 'Result' tile (e.g. '3rd of 6'), taken from the report's own text via homeSnapshot (src/table/home-snapshot.ts); cash and position-less reports are unchanged. Verified: judge round 1 PASS 9/9 incl. Chromium and WebKit, review 1 round with no blockers. Assumptions to review: A-1..A-4, D-1, D-2, Q-1 label 'Result'. Risks/follow-ups: sit-and-go left via Home within 1.5 s has no report and does not show (TASK-5.12); diff 492 lines vs 320 budget from copied test fixtures.
<!-- SECTION:FINAL_SUMMARY:END -->
