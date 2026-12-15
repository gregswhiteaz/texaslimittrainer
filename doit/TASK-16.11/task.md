File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.11 - Replays-reproduce-every-bot-bluff.md

Task TASK-16.11 - Replays reproduce every bot bluff
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 14000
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
As a player, I want a replayed hand to reproduce every bot bluff, so that I can replay a hand and study the exact bluff I faced.

REQ-110.8: whether a bot bluffs is drawn from its seeded generator (original REQ-028.1), so replaying with the same replay code and user actions reproduces every bluff (REQ-028.2). REQ-110.12: a replay code from v1.1.0 or earlier deals the same cards; bot actions may differ; stored hand records and statistics are unchanged.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Keep the 1,000-hand replay inside the normal suite's time budget, or move it to the slow group if it is not.

Plan key: E01-S12 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given 1,000 seeded Mixed 6-max hands with their replay codes and recorded user actions, When each hand is replayed, Then every bot action, bluffs included, is identical to the original [REQ-110.8]
- [ ] #2 Given replay codes captured from v1.1.0 with their dealt hole cards and boards as fixtures, When they are replayed now, Then every seat's hole cards and the board are identical [REQ-110.12]
- [ ] #3 Given hand history and statistics stored by v1.1.0, When the app loads them, Then they load without migration and every stored hand and statistic shows the same values [REQ-110.12]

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

