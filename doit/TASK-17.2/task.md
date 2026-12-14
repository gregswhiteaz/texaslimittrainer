File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-17.2 - River-bet-ranges-keep-the-balanced-share-of-Air-and-missed-draws.md

Task TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 3000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-5
Parent: TASK-17 - Get hints and grades that account for bluffs
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 1 total):
└─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]

Dependents (3 direct, 19 total):
├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do]
│  ├─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.6 - Playtest CLI reports bluff figures per style [To Do]
│  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do]
│  │  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  │  ├─ TASK-16.12 - TAG pure bluffs pay for themselves [To Do]
│  │  │  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do]
│  │  │  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do]
│  │  │  │     └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do]
│  │  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  │  ├─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do]
│  │  │  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  │  │  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  │  │  ├─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do]
│  │  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  │  │  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  │  │  └─ TASK-16.14 - The Calling station never bluffs [To Do]
│  │  │     ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │     └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  │  └─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do] (shown above)
│  ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do]
│  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do] (shown above)
│  │  │  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do] (shown above)
│  │  │  └─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do] (shown above)
│  │  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do] (shown above)
│  │  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do] (shown above)
│  │  ├─ TASK-16.11 - Replays reproduce every bot bluff [To Do]
│  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.14 - The Calling station never bluffs [To Do] (shown above)
│  │  └─ TASK-16.16 - Bots bluff in every game type and table size [To Do]
│  │     └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do] (shown above)
│  │  ├─ TASK-16.11 - Replays reproduce every bot bluff [To Do] (shown above)
│  │  ├─ TASK-16.14 - The Calling station never bluffs [To Do] (shown above)
│  │  └─ TASK-16.16 - Bots bluff in every game type and table size [To Do] (shown above)
│  └─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do] (shown above)
├─ TASK-17 - Get hints and grades that account for bluffs [To Do]
└─ TASK-17.3 - Hints stay within 1 second with bluff-aware ranges [To Do]
   └─ TASK-17 - Get hints and grades that account for bluffs [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want river advice that counts busted hands as possible bluffs when an opponent bets, so that the advice calls down with bluff-catchers at the right price instead of folding.

REQ-113.2: on the river a bet keeps Strong and Pair (k combos) plus a = floor(k / (P + 1)) combos chosen from Air and Draw together (a Draw on the river is a missed draw), P = pot before the bet / big bet. Fractional P is used unrounded (v1.1, Q-20). Same fixed lowest-showdown-value-first order as E02-S01 (lower high card, then lower second card, then fixed suit order clubs < diamonds < hearts < spades, higher card's suit first), same too-few rule (keep all Air and Draw, add nothing else). Check, call and raise rows unchanged. REQ-113.7: bots (BOT_ADVICE, typical-player basis only, never observed stats) and hints use the same estimateOpponentRanges narrowing; confirm it with a test so they cannot drift. Re-pin any river golden spots that move, with reasons (REQ-114.1); grading rules unchanged (REQ-114.2).

## Requirements covered
- REQ-113 (Must): Range model includes bluffs — When the range model narrows an opponent's range for a bet, it shall keep the balanced bluff share of Air hands alongside the classes it keeps today.
- REQ-114 (Must): Advice regression and calling results — When the range model changes, the project shall re-check the golden-spot suite and the grading rules, and an advice-following seat's river calls against bot bets shall break even or better.

Covers: REQ-113, REQ-114

## Notes
Bot decisions change again on the river: run and record the Mixed 6-max --check-styles playtest (global DoD).

Plan key: E02-S02 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a river view where the opponent bet into a pot of 3 big bets with 8 Strong and Pair combos, 3 Draw combos and 3 Air combos in range, When the range is narrowed, Then it keeps the 8 Strong and Pair combos plus the 2 Air-or-Draw combos with the lowest showdown value (floor(8 / 4) = 2) [REQ-113.2, REQ-113.3]
- [ ] #2 Given the river board Kh 9h 4c 2s Jd and a bettor range of the Strong and Pair combos KsKc, 9s9c, AdKd and QsJs (k = 4) and the missed draws Ah8h, 7h6h and 5h3h, When the opponent bets with P = 3, Then the narrowed range is KsKc, 9s9c, AdKd, QsJs and 5h3h (a = floor(4 / 4) = 1, five high is the lowest showdown value), 5 combos; and with P = 1 (a = floor(4 / 2) = 2) it is those 4 plus 5h3h and 7h6h, 6 combos, with Ah8h dropped in both [REQ-113.2, REQ-113.3]
- [ ] #3 Given a river bet with 8 Strong and Pair combos, P = 1 (a = 4) and only 3 Air and Draw combos, When the range is narrowed, Then all 3 are kept and no other combo is added (11 combos) [REQ-113.4]
- [ ] #4 Given a river view where the opponent checked, called or raised, When the range is narrowed, Then the result is exactly today's (Pair, Draw, Air / Pair, Draw / Strong, Draw) [REQ-113.5]
- [ ] #5 Given the same flop, turn and river views seen from a bot seat, When the bot's advice and the hint's typical-player advice estimate the opponents' ranges, Then the narrowed combos are identical on every street [REQ-113.7]
- [ ] #6 Given a bot decision in a session where the user has 30 or more observed hands, When the bot estimates ranges, Then it uses the typical-player basis only and passes no observed stats [REQ-113.7]
- [ ] #7 Given the golden-spot suite after the river change, When npm test runs, Then it passes at 100%, each re-pinned spot has a one-line reason and the changed-spot list (or 'none') is recorded in the story document [REQ-114.1]
- [ ] #8 Given the graded-examples golden file, When it runs after the river change, Then every example passes with the grading rules unchanged [REQ-114.2]

Definition of Done:
--------------------------------------------------
- [ ] #1 docs/advice/range-model.md documents the river rule (Air and Draw together, missed draws) with a worked river example and states that bots and hints share the narrowing [REQ-113.8]
- [ ] #2 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #4 Coverage thresholds from the original baseline still hold
- [ ] #5 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #6 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #7 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #8 No new network requests and no stored data format change [REQ-110.12]
- [ ] #9 CI workflow is green on the story's branch
- [ ] #10 Story documentation is written and published to Backlog.md

