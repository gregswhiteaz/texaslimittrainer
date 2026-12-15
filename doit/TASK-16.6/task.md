File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.6 - Playtest-CLI-reports-bluff-figures-per-style.md

Task TASK-16.6 - Playtest CLI reports bluff figures per style
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 9000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 4 total):
└─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [completed]
   └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
      └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
         └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]

Dependents (5 direct, 9 total):
├─ TASK-16 - Play against bots that bluff [To Do]
├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.12 - TAG pure bluffs pay for themselves [To Do]
│  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do]
│  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do]
│     └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do]
│  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
├─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
└─ TASK-16.14 - The Calling station never bluffs [To Do]
   ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
   └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)

Description:
--------------------------------------------------
As a maintainer tuning bot styles, I want the playtest CLI to print each style's bluff figures, so that I can see whether each style bluffs as its profile says.

REQ-111.8 (report part): per style, from the E01-S02 harness record: count of continuation-bet bluffs, semi-bluffs and river bluffs; river bluff share = river bluffs / all river bets (value and bluff); heads-up continuation-bet rate = flop bets (value and bluff) on flops where the style made the last preflop raise and has exactly one live opponent and no one has bet the flop before its turn, divided by those flops (flops where an opponent bet first are left out of both counts; REQ-111.1 v1.2); share of pure bluffs (c-bet and river bluffs) whose hand the bluffer won without a showdown; mean break-even fold rate bet / (pot + bet) of those pure bluffs. REQ-112.2: for the Mixed line-up the win-without-showdown share and the mean break-even fold rate are printed with no pass bar.

## Requirements covered
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.
- REQ-112 (Should): Bluffs are profitable — In a seeded 100,000-hand all-TAG 6-max playtest, TAG's pure bluffs shall win without a showdown at least as often as the mean break-even fold rate of those bluffs.

Covers: REQ-111, REQ-112

Plan key: E01-S06 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a seeded playtest, When it finishes, Then the output has one bluff line per seated style with its continuation-bet bluff, semi-bluff and river bluff counts [REQ-111.8]
- [ ] #2 Given a style with 10 river bets of which 2 were river bluffs, When the report prints, Then its river bluff share is 20.0% [REQ-111.8]
- [ ] #3 Given a style that made the last preflop raise on 50 flops with exactly one live opponent, on 10 of which the opponent bet before the style's turn, and that bet (value or bluff) on 28 of the other 40, When the report prints, Then its heads-up continuation-bet rate is 70.0% (28 / 40) [REQ-111.1, REQ-111.8]
- [ ] #4 Given a style's pure bluffs with break-even fold rates 0.20, 0.25 and 0.15, two of which won the hand without a showdown, When the report prints, Then it shows a win-without-showdown share of 66.7% and a mean break-even fold rate of 20.0% [REQ-111.8]
- [ ] #5 Given a style with no river bets, no heads-up raised flops or no pure bluffs, When the report prints, Then the matching figure reads n/a [REQ-111.8]
- [ ] #6 Given a Mixed line-up run, When it finishes, Then it prints the pure-bluff win-without-showdown share and mean break-even fold rate marked as reported with no pass bar, and they never change the exit code [REQ-112.2]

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

