---
id: TASK-10.19
title: >-
  Group thousands in every amount on the Report, Statistics and Game Config
  screens
status: To Do
assignee: []
created_date: '2026-11-29T14:16:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-2
dependencies:
  - TASK-3.19
references:
  - doc-221
parent_task_id: TASK-10
priority: low
type: feature
ordinal: 282000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
TASK-3.19 added src/table/money.ts (groupDigits/dollars/chips, locale-independent). The Table now reads $1,240 and 1,500 chips, but the Session Report (session-report.ts), Statistics, Game Config and the playtest CLI still print amounts as $1240. REQ-060.4 asks for US dollars with thousands separators throughout. Session results and totals can pass $1,000, so the user can see ungrouped amounts on those screens.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given a Session Report whose result is +$1,240 and a stake list including amounts of $1,000 or more, When the report and Game Config are shown, Then every amount of 1,000 or more reads with thousands separators (e.g. "$1,240") and none is ungrouped
- [ ] #2 Given the Statistics screen with totals of 1,000 or more, When it is shown, Then every amount and count uses the same grouping as the Table (money.ts / groupDigits)
- [ ] #3 Given a sit-and-go report, When it is shown, Then chip amounts are grouped and carry no $ sign
<!-- AC:END -->
