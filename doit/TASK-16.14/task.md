File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.14 - The-Calling-station-never-bluffs.md

Task TASK-16.14 - The Calling station never bluffs
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 20000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 7 total):
├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed]
│  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
│  │  └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
│  │     └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
│  └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)
├─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [completed]
│  └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
└─ TASK-16.6 - Playtest CLI reports bluff figures per style [completed]
   └─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [completed]
      └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-16 - Play against bots that bluff [To Do]
└─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do]
   └─ TASK-16 - Play against bots that bluff [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want Calling station bots that never bluff, so that I learn that a Calling station's bets mean a real hand.

REQ-111.5: 0 bluffs from the Calling station in the 100,000-hand Mixed 6-max playtest. calling-station.json authors zero probabilities for all three bluff rules, each with a justification (REQ-110.6). --check-styles fails on any Calling station bluff (REQ-111.8). Its REQ-027 bands still hold (REQ-111.6).

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.

Covers: REQ-110, REQ-111

Plan key: E01-S10 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given calling-station.json, When it is parsed, Then it holds zero continuation-bet, semi-bluff and river-bluff probabilities, each with a justification of at least 10 words [REQ-110.6, REQ-111.5]
- [ ] #2 Given a Calling station in spots with 1, 2 and 3 live opponents that otherwise meet every condition of each bluff rule, When it decides with any seeded roll, Then its move is its value decision [REQ-111.5]
- [ ] #3 Given the Mixed 6-max 100,000-hand --check-styles playtest, When it finishes, Then the Calling station's bluff counts are all 0 and its VPIP, PFR and aggression are inside their REQ-027 bands [REQ-111.5, REQ-111.6]
- [ ] #4 Given Calling station figures with 1 recorded bluff, When --check-styles judges them, Then it prints an 'Outside band' line and exits 1 [REQ-111.8]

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

