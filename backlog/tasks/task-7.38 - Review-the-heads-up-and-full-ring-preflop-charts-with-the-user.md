---
id: TASK-7.38
title: Review the heads-up and full-ring preflop charts with the user
status: Done
assignee:
  - '@claude'
created_date: '2026-11-26T14:18:00Z'
updated_date: '2026-11-28T23:36:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
  - spike
milestone: m-1
dependencies:
  - TASK-7.27
references:
  - doc-164
documentation:
  - doc-207
parent_task_id: TASK-7
priority: low
ordinal: 259000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up from TASK-7.27 (doc-164). The heads-up and full-ring preflop charts were authored by Claude (TASK-7.6) and have not been reviewed by the user, as the 6-max chart was in TASK-7.19. Print them with npm run chart:print -- heads-up and npm run chart:print -- full-ring.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the printed heads-up and full-ring charts, When the user reviews them, Then each requested change is recorded on this task and applied (or the charts are approved as they are)
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Apply C-1..C-8 (19 cells, 2 texts) to heads-up.json and full-ring.json (Q-1 A, Q-2 A)
2. New chart-review acceptance test: no inversions, seat order, changes applied, grid pins, other spots untouched
3. signoff.md confirms applied cells match the approved list

Full spec: doit/TASK-7.38/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
TASK-7.41 (Q-3, user 2026-11-28): the 18 full-ring re-raise spots (9 re-raise, 9 re-raise-not-mine) were reviewed and signed off there. This task keeps the other 32 full-ring spots and the 6 heads-up spots.

TASK-7.42 (user 2026-11-28): the 4 full-ring blind-defence spots (SB/BB early and late) were reviewed and signed off there; late cells unchanged (the 13 BB blind-defence dominance inversions remain for this task).

User review 2026-11-28 (AC#1): approved change list C-1..C-7 (Q-1 A) and the FR BB blind-defence fix C-8, fold 98o/87o (Q-2 A); the other 29 in-scope spots approved as they are. Build: 19 cells + 2 texts applied, matching the approved list exactly (doit/TASK-7.38/signoff.md); new chart-review acceptance test; gate PASS.

Step 6a: none. FR re-raise-not-mine UTG-AQs vs UTG+1 seat-order point was signed off by the user in TASK-7.41; reported for the user to decide.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Applied the user-approved review of the heads-up and full-ring charts: 19 cells and 2 texts changed (Q-1 A: C-1..C-7; Q-2 A: C-8 folds 98o/87o in FR BB blind-defence). Dominance inversions went from 87 to 0 across the 37 spots, and the full-ring seat-order break (UTG+1 narrower than UTG on AQo) is fixed. The other 29 spots are approved as they are. A new test pins the 37 signed-off grids by SHA-256. Verified: judge PASS in round 1 (7/7, 26 end-to-end advice cases); npm test 1599 passed; test:slow 27 files and 114 tests; lint and typecheck clean. Review: no blocking findings (1 NIT). Assumptions to review: A-1 to A-3 in the story doc. Known limitation: FR re-raise-not-mine UTG continues AQs while UTG+1 folds it (signed off in TASK-7.41), left alone. This is the last MVP story.
<!-- SECTION:FINAL_SUMMARY:END -->
