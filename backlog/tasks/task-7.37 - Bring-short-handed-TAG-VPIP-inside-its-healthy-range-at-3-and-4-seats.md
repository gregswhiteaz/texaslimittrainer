---
id: TASK-7.37
title: Bring short-handed TAG VPIP inside its healthy range at 3 and 4 seats
status: Done
assignee:
  - '@claude'
created_date: '2026-11-26T10:09:00Z'
updated_date: '2026-12-15T04:21:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-1
dependencies:
  - TASK-7.35
references:
  - doc-158
documentation:
  - doc-183
parent_task_id: TASK-7
priority: low
ordinal: 257000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up from TASK-7.35 (doc-158). Over 100,000 all-TAG cash hands (seed 42), VPIP is 31.1 at 3 seats and 28.1 at 4 seats against the 6-max healthy range 20-28. VPIP comes from the preflop charts (3-7 seats use the 6-max chart via referenceSizeOf), not the postflop ranges TASK-7.35 changed. 4-seat WTSD 42.5 at 10k is sampling noise (41.5 at 100k, inside) and is not tracked.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given all-TAG cash play at 3 and 4 seats, When 100,000 hands are measured (opt-in slow group), Then VPIP is inside 20-28 and PFR, aggression, WTSD and W$SD stay inside their 6-max healthy ranges, with before/after figures recorded
- [x] #2 Given 2, 6 and 9 seat tables, When the same playtests run, Then their output is byte-identical to before (no change outside 3-5 seats)
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. TAG bot at 3-4 dealt-in seats: BTN/SB unopened spots use the 6-max CO opening cells (derived chart in src/bots/tag.ts; shared chart and advice untouched)
2. Style check uses the same chart
3. Fast acceptance test + opt-in 100k slow test at 3/4 seats
4. 2/5/6/7/9-seat playtest output byte-identical (cmp vs base)
5. Docs before/after figures

Full spec: doit/TASK-7.37/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Locked edit: tests/playtest/summary.acceptance.test.ts (owner TASK-1.26) withAwards drops 'returned' (Q-1 autopilot).

Build: TAG at 3-4 dealt-in seats opens BTN/SB with the 6-max CO cells (derived chart in src/bots/tag.ts); style check uses it; 100k slow test 3 seats 23.6/17.3/65.2/41.7/52.4, 4 seats 23.9/17.7/64.7/41.7/51.9 (all inside); 2/5/6/7/9 seats byte-identical; gate PASS

Step 6a: TASK-7.40 AC added (re-measure 3/4-seat TAG stats after chart reshape); created TASK-7.46 (3-seat TAG aggression vs style band; make postflop test able to fail).

tests/bots/tag-short-handed.acceptance.test.ts unlocked by TASK-16.1 Q-2 (autopilot): re-pin for the TAG river bluff; exact equality kept, no assertion removed or loosened.

tests/bots/tag-short-handed.acceptance.test.ts unlocked by TASK-16.3 Q-2 (autopilot): re-pin for the TAG continuation-bet bluff; independent oracle, no assertion removed or loosened.

tests/bots/tag-short-handed.acceptance.test.ts unlocked by TASK-16.4 Q-2 (autopilot): re-pin for the TAG semi-bluff; independent oracle/values, no assertion removed or loosened.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Short-handed TAG now opens BTN and SB unopened with the CO range at 3 and 4 dealt-in seats (TAG only; user advice and 2/5/6/7/9 seats byte-identical). 100k all-TAG: 3 seats VPIP 31.1 -> 23.6, 4 seats 28.1 -> 23.9; all five stats inside 6-max healthy ranges. Judge PASS r1, gates green. Review: locked tests/playtest/summary.acceptance.test.ts (TASK-1.26) fixture edited (withAwards drops 'returned'), auto-accepted Q-1 - please review. Assumptions A-1..A-4 in doc. Follow-ups: re-measure after TASK-7.40; TAG 3-seat aggression 65.2 exceeds --check-styles band 65.0 (pre-existing).
<!-- SECTION:FINAL_SUMMARY:END -->
