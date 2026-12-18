---
id: TASK-16.17
title: >-
  Decide whether to strengthen the river-call check and review river calls
  against the Rock
status: Done
assignee: []
created_date: '2026-12-16T06:07:00Z'
updated_date: '2026-12-18T00:43:00Z'
labels:
  - spike
  - follow-up
  - dream-bot-bluffing
  - wont-do
milestone: m-6
dependencies:
  - TASK-16.15
references:
  - doc-326
parent_task_id: TASK-16
priority: medium
ordinal: 296000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Spike from TASK-16.15 (doc-326). Two findings need a user decision:
1. The REQ-114.3 pass bar (mean result >= 0 big bets per river call, counting the whole pot won) is lenient: a sabotaged advisor that calls only hands the advice would fold still scored +1.37 BB/call over 5,000 hands, so the bar cannot detect the advice folding too often on the river. A stricter measure (e.g. compare calls with folds, or the whole hand's net result) would need a requirements change.
2. Judge J-1-01: outside the judged Mixed 6-max line-up, small samples lost on river calls (heads-up vs a Rock, 300 hands: 9 calls, all -1.00 BB; Soft 3-handed sit-and-go: 6 calls, mean -0.91). The advice may call too much against the never-bluffing Rock; the samples are tiny and should be sized up first (e.g. --check-river-calls on larger heads-up and short-handed runs).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given the two findings above, When the user has reviewed sized-up measurements, Then the user decides whether to change REQ-114.3 and/or the advice against non-bluffing styles, and the decision is recorded in this task
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Will not do: closed by user decision on 2026-12-17. No measurements were run; REQ-114.3 and the advice are unchanged.
<!-- SECTION:FINAL_SUMMARY:END -->
