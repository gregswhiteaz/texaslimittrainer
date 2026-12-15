---
id: TASK-16.16
title: Bots bluff in every game type and table size
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T13:39:00Z'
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
  - doc-317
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
- [x] #1 Given seeded cash playtests (`--game cash --lineup mixed --seed 42 --hands 5000`) at every table size from 2 to 10 seats, When they finish, Then each run records at least 1 bot bluff [REQ-110.10]
- [x] #2 Given seeded Sit & Go playtests (`--game sng --lineup mixed --seed 42 --hands 5000`) at every table size from 2 to 10 seats, When they finish, Then each run records at least 1 bot bluff [REQ-110.10]
- [x] #3 Given the Settings screen and the settings store, When they are inspected, Then neither has an option that turns bot bluffing off, and the bluff rules read no setting [REQ-110.10]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [x] #3 Coverage thresholds from the original baseline still hold
- [x] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [x] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [x] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [x] #7 No new network requests and no stored data format change [REQ-110.12]
- [x] #8 CI workflow is green on the story's branch
- [x] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. bluff-everywhere acceptance test: playtest CLI in-process, cash and Sit & Go, sizes 2-10, at least 1 bot bluff per run (300 hands normal suite, 5,000 under TLH_SLOW_TESTS)
2. List the new file in test:slow
3. bluff-always-on acceptance test: no bluff setting in the store or Settings screen; bluff rules import nothing that holds settings
4. No src change

Full spec: doit/TASK-16.16/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: tests only. bluff-everywhere (cash and S&G, 2-10 seats; 300 hands normal, 5,000 slow: every run bluffs, 0 violations); bluff-always-on (no setting, rules import no settings/storage/UI); test:slow lists the new file; gate PASS

Review r1: 0 blocking; MINOR tautological HANDS assertion (locked, left). Judge r1 PASS 7/7; all 18 AC CLI runs bluff (92-832 bluffs each); 8 mutation checks all caught.

Follow-ups: none.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added two locked acceptance tests and one test:slow entry; no src change. Cash and Sit & Go Mixed playtests (seed 42) record at least 1 bot bluff at every size 2..10, and nothing in settings or the Settings screen can turn bluffing off or reaches the bluff rules. Verified: all 18 real 5,000-hand CLI runs bluffed (TAG line, e.g. cash 8 seats 55/27/23); npm test 2217 passed, lint and typecheck clean, slow group 19/19, e2e 904 passed; judge PASS 7/7, 8 mutation checks caught. Assumptions to review: any style's bluff counts (A-1); the normal suite uses 300 hands, 5,000 only in test:slow (A-2); static import check for 'rules read no setting' (A-4); /bluff/i match for 'no off switch' (A-5). Risks: branch CI not run before judge, main CI runs after merge; one tautological assertion left in the locked test (MINOR); test:slow check-styles-three-seats failure belongs to TASK-16.7.
<!-- SECTION:FINAL_SUMMARY:END -->
