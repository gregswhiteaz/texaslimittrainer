---
id: TASK-7.16
title: Label advice as approximate at non-reference table sizes
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-30T10:36:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-7.6
  - TASK-7.4
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-239
parent_task_id: TASK-7
priority: medium
type: feature
ordinal: 141000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want advice at 3, 4, 5, 7 or 8 players to say it is approximate, so that I know how far to trust advice at those table sizes.

Every recommendation and grade at table sizes 3, 4, 5, 7 and 8 carries the label 'approximate (based on <reference size>)' using the mapping 3-7 -> 6-max and 8 -> full ring. Hint (E08) and Hand Review (E09) display the label.

## Requirements covered
- REQ-041 (Should): Approximate and short-stack labels — Where the table size is not a reference size, every hint and review entry shall carry the label "approximate"; where the user's stack in a sit-and-go is below 10 big bets, advice shall add a one-sentence short-stack note.

Covers: REQ-041

Plan key: E07-S16 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a decision at table size 3, 4, 5 or 7, When advice is requested, Then the result carries the label 'approximate (based on 6-max)' [REQ-041.1]
- [x] #2 Given a decision at table size 8, When advice is requested, Then the result carries the label 'approximate (based on full ring)' [REQ-041.1]
- [x] #3 Given a decision at table size 2, 6, 9 or 10, When advice is requested, Then the result carries no approximate label [REQ-041.1]
- [x] #4 Given a graded decision at table size 5, When the grade result for the review entry is produced, Then it carries the same approximate label as the recommendation [REQ-041.1]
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
1. recommend() adds approximateLabel from dealt-in seats (3/4/5/7 -> based on 6-max; 8 -> based on full ring; 2/6/9/10 -> null)
2. Grade results carry it via result.recommendation
3. Unit + acceptance tests; playtest --size 5 --check-advice clean

Full spec: doit/TASK-7.16/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: recommend() adds approximateLabel; locked/related tests re-pinned under Q-1/Q-2 (type-only cast; expected values gain approximateLabel, strictness unchanged); approximateLabel also rejects non-integers; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added approximateLabel to recommend() results: 'approximate (based on 6-max)' at 3/4/5/7 players, 'approximate (based on full ring)' at 8, null at 2/6/9/10. Grades carry it in recommendation.approximateLabel. Verified: judge 7/7 PASS, 1780 tests pass, lint/typecheck clean, 10,000-hand playtest 0 invariant violations and 0 advice mismatches. Review: 1 round, nothing blocking. Assumptions to review: A-1 table size = dealt-in seats; A-2 label via recommendation not top-level GradeResult; A-3 field name/type; Q-1/Q-2 auto-accepted locked-test edits (type-only cast in review-numbers; re-pinned expectations in table-sizes and postflop tests). Follow-ups: on-screen display is owned by TASK-8.4 and TASK-9.9.
<!-- SECTION:FINAL_SUMMARY:END -->
