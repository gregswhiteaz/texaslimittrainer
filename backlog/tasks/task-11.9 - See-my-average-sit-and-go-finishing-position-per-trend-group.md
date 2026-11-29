---
id: TASK-11.9
title: See my average sit-and-go finishing position per trend group
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-11-29T06:49:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-11.5
  - TASK-11.4
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-213
parent_task_id: TASK-11
priority: high
type: feature
ordinal: 156000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to see my average sit-and-go finishing position and how many sit-and-gos each trend group holds, so that I can track tournament results alongside cash results.

Sit-and-go play exists from E05 (M3), so this Must clause lands in M3. A sit-and-go result belongs to the trend group that contains its last hand. Per group the screen shows the average finishing position of ended sit-and-gos (one decimal) and their count. Hidden when the game-type filter is Cash; groups with no ended sit-and-go show no average.

## Requirements covered
- REQ-048 (Must): Statistics screen trends — The Statistics screen shall chart the user's Major errors per 100 hands and BB/100 over all stored hands, grouped per 500 hands by default and switchable to per session or per day, filtered by table size and game type.

Covers: REQ-048

## Notes
Finishing position and starting player count come from the session record stored by E05-S05 (same wave, so no dependency edge); tests seed ended sit-and-go session records as fixtures.

Plan key: E11-S05 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given seeded ended sit-and-go session records finishing 2nd, 4th and 2nd whose last hands fall in hands 501-1,000, When the per-500 grouping is shown, Then that group shows average finishing position 2.7 and 3 sit-and-gos [REQ-048.5]
- [x] #2 Given grouping per session, When an ended sit-and-go that finished 3rd of 6 is shown, Then its group shows average finishing position 3.0 and 1 sit-and-go [REQ-048.5]
- [x] #3 Given the game type filter is Cash, When the Statistics screen is shown, Then no sit-and-go results are shown [REQ-048.5, REQ-048.2]
- [x] #4 Given a seeded data set of 3,000 hands with 12 ended sit-and-gos, When each grouping is shown, Then every average finishing position and count equals the value recomputed from the stored session records [REQ-048.5]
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
1. trendData() returns finishes: sessionId -> finishingPosition from valid session records
2. Statistics view gets optional per-group sit-and-go rows (count + exact 1-dp average), counted in the group holding the SnG's last filtered hand
3. 'Sit-and-go results' card (Group / Average finish / Sit-and-gos), hidden under Cash filter or with no SnG hands
4. Unit, render and 3,000-hand fake-IndexedDB recompute test (normal suite) + Playwright

Full spec: doit/TASK-11.9/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: per-group sit-and-go rows (count + avg finish) and 'Sit-and-go results' card; recorded deviation: rows use each group's own hand list from groupHands instead of slicing by first/last hand number (wrong across midnight under Day grouping); 1642 unit pass; gate PASS

Follow-ups: none above the value bar (doc-213).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Statistics screen now has a 'Sit-and-go results' card: per trend group (per 500 hands, session or day) the average finishing position of ended sit-and-gos (one decimal) and their count, hidden under the Cash filter. Finishes come from stored session records via trendData().finishes. Verified: npm test 1642 passed, coverage 92.66%, e2e 447 passed (Chromium+WebKit, axe), judge PASS round 1, CI and Visual green. Review: Q-1 card texts/layout auto-accepted; assumptions A-1..A-6 (ended = has finishingPosition; per-500 shows complete groups only). Deviation: rows use each group's own hand list so Day grouping counts a midnight-spanning sit-and-go on its last hand's day. Non-blocking: pointLabel duplicates groupLabel (MINOR), sitAndGoRows callback param (NIT). No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
