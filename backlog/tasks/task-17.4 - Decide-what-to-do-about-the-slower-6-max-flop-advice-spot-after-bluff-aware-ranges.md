---
id: TASK-17.4
title: >-
  Decide what to do about the slower 6-max flop advice spot after bluff-aware
  ranges
status: Done
assignee: []
created_date: '2026-12-16T06:17:00Z'
updated_date: '2026-12-18T00:43:00Z'
labels:
  - spike
  - follow-up
  - dream-bot-bluffing
  - wont-do
milestone: m-6
dependencies: []
references:
  - doc-307
parent_task_id: TASK-17
priority: medium
ordinal: 297000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found while specifying TASK-17.3 (see doit/TASK-17.3/spec.md and qa.md). The opt-in scale-1 headroom check in tests/advice/postflop.perf.test.ts (TASK-7.34/7.39) fails on main: 'actions: 6-max flop facing a bet, one opponent' measures ~21 ms against its 18.75 ms headroom (75% of a 25 ms target); before TASK-17.1 it measured ~10 ms. Cause: TASK-17.1's bluff share keeps Air in the bettor's range, so callingRange differs from the whole range, the shortcut at src/advice/postflop.ts:216-220 no longer applies and a second equity run happens (:221-235). The default test:slow (scale 20) still passes, and the 1.0 s hint bound (REQ-117.2) holds with p95 under 15 ms. Options: (a) raise that spot's target to 50 ms (headroom 37.5 ms) with a comment citing TASK-17.1; (b) speed up recommendPostflop (advice code change); (c) leave the scale-1 check failing.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given the measurements above, When the user chooses (a), (b) or (c), Then the decision is recorded in this task and, if (a) or (b), a story or AC carries it out
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Will not do: closed by user decision on 2026-12-17. None of options (a), (b) or (c) was carried out; the opt-in scale-1 headroom check was left as is.
<!-- SECTION:FINAL_SUMMARY:END -->
