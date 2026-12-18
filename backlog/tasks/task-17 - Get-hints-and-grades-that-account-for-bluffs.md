---
id: TASK-17
title: Get hints and grades that account for bluffs
status: Done
assignee: []
created_date: '2026-12-14T16:21:00Z'
updated_date: '2026-12-18T00:40:00Z'
labels:
  - epic
  - dream-bot-bluffing
dependencies:
  - TASK-17.1
  - TASK-17.2
  - TASK-17.3
documentation:
  - doc-303
  - doc-304
type: feature
ordinal: 20
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Hints and grades count the balanced bluff share when an opponent bets, with every moved golden spot justified.

Done when: every child story is Done (this epic depends on all of its stories).

Plan key: E02 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Bet ranges keep the balanced bluff share of Air (river: Air and Draw) hands, deterministically [G-5]
- [ ] #2 The golden-spot suite passes at 100% with every re-pinned spot justified and grading rules unchanged [G-5]
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed by user decision on 2026-12-17. All stories are Done except spike TASK-17.4, closed as will not do. Epic acceptance criteria were not re-verified at closure and are left unchecked.
<!-- SECTION:FINAL_SUMMARY:END -->
