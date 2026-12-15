---
id: TASK-16.16
title: Bots bluff in every game type and table size
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T12:44:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.3
  - TASK-16.4
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 22000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want bots to bluff in every game type at every table size, so that I practise against bluffs wherever I play.

REQ-110.10: bluffs apply in cash games and Sit & Go, at every table size from heads-up (2) to full ring (10), with no setting to turn them off.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
9 sizes x 2 game types x 5,000 hands; move to the slow group if it exceeds the normal suite's time budget.

Plan key: E01-S13 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given seeded cash playtests (`--game cash --lineup mixed --seed 42 --hands 5000`) at every table size from 2 to 10 seats, When they finish, Then each run records at least 1 bot bluff [REQ-110.10]
- [ ] #2 Given seeded Sit & Go playtests (`--game sng --lineup mixed --seed 42 --hands 5000`) at every table size from 2 to 10 seats, When they finish, Then each run records at least 1 bot bluff [REQ-110.10]
- [ ] #3 Given the Settings screen and the settings store, When they are inspected, Then neither has an option that turns bot bluffing off, and the bluff rules read no setting [REQ-110.10]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #7 No new network requests and no stored data format change [REQ-110.12]
- [ ] #8 CI workflow is green on the story's branch
- [ ] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. bluff-everywhere acceptance test: playtest CLI in-process, cash and Sit & Go, sizes 2-10, at least 1 bot bluff per run (300 hands normal suite, 5,000 under TLH_SLOW_TESTS)
2. List the new file in test:slow
3. bluff-always-on acceptance test: no bluff setting in the store or Settings screen; bluff rules import nothing that holds settings
4. No src change

Full spec: doit/TASK-16.16/spec.md
<!-- SECTION:PLAN:END -->
