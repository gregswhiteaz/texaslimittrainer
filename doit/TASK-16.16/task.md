File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.16 - Bots-bluff-in-every-game-type-and-table-size.md

Task TASK-16.16 - Bots bluff in every game type and table size
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 22000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 5 total):
├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed]
│  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
│  │  └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
│  │     └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
│  └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)
└─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [completed]
   └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-16 - Play against bots that bluff [To Do]

Description:
--------------------------------------------------
As a player, I want bots to bluff in every game type at every table size, so that I practise against bluffs wherever I play.

REQ-110.10: bluffs apply in cash games and Sit & Go, at every table size from heads-up (2) to full ring (10), with no setting to turn them off.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
9 sizes x 2 game types x 5,000 hands; move to the slow group if it exceeds the normal suite's time budget.

Plan key: E01-S13 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given seeded cash playtests (`--game cash --lineup mixed --seed 42 --hands 5000`) at every table size from 2 to 10 seats, When they finish, Then each run records at least 1 bot bluff [REQ-110.10]
- [ ] #2 Given seeded Sit & Go playtests (`--game sng --lineup mixed --seed 42 --hands 5000`) at every table size from 2 to 10 seats, When they finish, Then each run records at least 1 bot bluff [REQ-110.10]
- [ ] #3 Given the Settings screen and the settings store, When they are inspected, Then neither has an option that turns bot bluffing off, and the bluff rules read no setting [REQ-110.10]

Definition of Done:
--------------------------------------------------
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #7 No new network requests and no stored data format change [REQ-110.12]
- [ ] #8 CI workflow is green on the story's branch
- [ ] #9 Story documentation is written and published to Backlog.md

