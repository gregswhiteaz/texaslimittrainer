File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.12 - TAG-pure-bluffs-pay-for-themselves.md

Task TASK-16.12 - TAG pure bluffs pay for themselves
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 15000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 9 total):
└─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [completed]
   ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed]
   │  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
   │  │  └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
   │  │     └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
   │  └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)
   ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [completed]
   │  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
   │  ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed] (shown above)
   │  └─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [completed]
   │     └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
   └─ TASK-16.6 - Playtest CLI reports bluff figures per style [completed]
      └─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [completed]
         └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-16 - Play against bots that bluff [To Do]

Description:
--------------------------------------------------
As a maintainer tuning bot styles, I want the all-TAG playtest to fail when TAG's pure bluffs win less often than their break-even fold rate, so that the bluffs the player learns from are profitable, as real limit bluffs are.

REQ-112.1: in a seeded 100,000-hand all-TAG 6-max playtest, TAG's pure bluffs' win-without-showdown share is at least the mean break-even fold rate of those bets; the run prints both figures and exits 0 only when this holds. REQ-112.2 (Mixed, no pass bar) is printed by E01-S06.

## Requirements covered
- REQ-112 (Should): Bluffs are profitable — In a seeded 100,000-hand all-TAG 6-max playtest, TAG's pure bluffs shall win without a showdown at least as often as the mean break-even fold rate of those bluffs.

Covers: REQ-112

Plan key: E01-S14 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given `npm run playtest -- --hands 100000 --size 6 --check-styles` (all TAG), When it finishes, Then it prints TAG's pure-bluff win-without-showdown share and mean break-even fold rate, the share is at least the mean, and it exits 0 [REQ-112.1]
- [ ] #2 Given all-TAG figures with a win-without-showdown share of 19.9% and a mean break-even fold rate of 20.0%, When the check judges them, Then it prints a REQ-112.1 failure line and exits 1 [REQ-112.1]
- [ ] #3 Given a Mixed line-up run with the share below the mean, When it finishes, Then the figures print as reported only and do not cause exit 1 [REQ-112.2]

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

