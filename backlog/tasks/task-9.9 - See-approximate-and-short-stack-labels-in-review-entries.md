---
id: TASK-9.9
title: See approximate and short-stack labels in review entries
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-30T18:24:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-9.3
  - TASK-7.16
  - TASK-7.17
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-248
parent_task_id: TASK-9
priority: medium
type: feature
ordinal: 148000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want review entries to show when their advice was approximate or affected by a short stack, so that I know how far to trust a grade at unusual table sizes and stack depths.

Grade results carry the same optional approximate label (E07-S16) and short-stack note (E07-S17) as the recommendation, as separate fields. Each review entry shows them when present. Sit-and-go tables arrive with E05; use a sit-and-go hand-record fixture.

## Requirements covered
- REQ-041 (Should): Approximate and short-stack labels — Where the table size is not a reference size, every hint and review entry shall carry the label "approximate"; where the user's stack in a sit-and-go is below 10 big bets, advice shall add a one-sentence short-stack note.

Covers: REQ-041

Plan key: E09-S08 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a hand at a table of 5 players, When the panel opens, Then every entry shows "approximate (based on 6-max)"; and at 8 players every entry shows "approximate (based on full ring)" [REQ-041.1]
- [x] #2 Given a hand at a table of 2, 6, 9 or 10 players, When the panel opens, Then no entry shows an approximate label [REQ-041.1]
- [x] #3 Given a sit-and-go hand where the user's stack was 9 big bets of the current level at a decision, When the panel opens, Then that entry shows exactly one short-stack sentence apart from the explanation; and an entry made at 10 big bets shows none [REQ-041.2]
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
1. storedReviewEntries derives approximateLabel/shortStackNote from each decision's view (no stored-format change)
2. ReviewPanel renders the label under the You/Advice line and the note after the explanation (Q-1 a)
3. raiseThenFold fixture; acceptance + unit tests; deterministic e2e review scenes (5/6/8-seat, short stack) at 1280x720 with wide fonts

Full spec: doit/TASK-9.9/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: review entries derive approximateLabel/shortStackNote from each decision's view and show them like the hint card (Q-1 a); no stored-format change (A-1); gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Review entries now show the approximate (6-max / full ring) label under the You/Advice line and the short-stack note after the explanation, matching the hint card. Labels are worked out from each decision's view (stored hand record unchanged). Verified: lint, typecheck, npm test (1836 passed), 28 Playwright review specs, judge round 1 PASS 10/10 in the real app at 5/6/7/8 players and a shrunken sit-and-go. Review assumptions: Q-1(a) layout, A-1 to A-5. Risks: old stored hands would need labels rebuilt; one MINOR test-strength note (no test deals in fewer players than configured); line budget 453 vs 430.
<!-- SECTION:FINAL_SUMMARY:END -->
