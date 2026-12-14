File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-17.1 - Flop-and-turn-bet-ranges-keep-the-balanced-bluff-share.md

Task TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 1000
Created: 2026-12-14 16:21 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-5
Parent: TASK-17 - Get hints and grades that account for bluffs
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Dependents (3 direct, 20 total):
├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do]
│  ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do]
│  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.12 - TAG pure bluffs pay for themselves [To Do]
│  │  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do]
│  │  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do]
│  │  │     └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do]
│  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do]
│  │  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  │  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  │  └─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do]
│  │     ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │     ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  │     └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do] (shown above)
│  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do] (shown above)
│  ├─ TASK-16.11 - Replays reproduce every bot bluff [To Do]
│  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.14 - The Calling station never bluffs [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  └─ TASK-16.16 - Bots bluff in every game type and table size [To Do]
│     └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
├─ TASK-17 - Get hints and grades that account for bluffs [To Do]
└─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [To Do]
   ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [To Do]
   │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
   │  ├─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [To Do]
   │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
   │  │  ├─ TASK-16.6 - Playtest CLI reports bluff figures per style [To Do]
   │  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
   │  │  │  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do] (shown above)
   │  │  │  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do] (shown above)
   │  │  │  ├─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do] (shown above)
   │  │  │  └─ TASK-16.14 - The Calling station never bluffs [To Do] (shown above)
   │  │  └─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do] (shown above)
   │  ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [To Do] (shown above)
   │  ├─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [To Do]
   │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
   │  │  ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do] (shown above)
   │  │  ├─ TASK-16.11 - Replays reproduce every bot bluff [To Do] (shown above)
   │  │  ├─ TASK-16.14 - The Calling station never bluffs [To Do] (shown above)
   │  │  └─ TASK-16.16 - Bots bluff in every game type and table size [To Do] (shown above)
   │  └─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do] (shown above)
   ├─ TASK-17 - Get hints and grades that account for bluffs [To Do] (shown above)
   └─ TASK-17.3 - Hints stay within 1 second with bluff-aware ranges [To Do]
      └─ TASK-17 - Get hints and grades that account for bluffs [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want advice that treats an opponent's flop or turn bet as possibly a bluff, so that the advice stops telling me to fold to every bet now that bots bluff.

REQ-113 amends original REQ-035.5 (bet row only). Today KEEP.bet in src/advice/ranges.ts keeps Strong, Pair, Draw and drops all Air. New rule for a flop or turn street whose most aggressive action by the opponent was a bet (AGGRESSION order raise > bet > call > check is unchanged): keep every Strong, Pair and Draw combo (k of them) plus a = floor(k / (P + 1)) Air combos, where P = pot before that bet / that street's bet size (small bet on the flop, big bet on the turn); a fractional P is used as is, with no rounding before the floor (v1.1, Q-20). Air then makes up 1 / (P + 2) of the result. Air combos are chosen in a fixed order, lowest showdown value first: lower high card first, then lower second card, then a fixed suit order (v1.1, Q-20): clubs < diamonds < hearts < spades (the engine's SUIT_CHARS 'cdhs' order in src/engine/cards.ts), compared on the higher card's suit first, then the lower card's suit, so identical views give identical ranges (original REQ-036). If the range has fewer than a Air combos, keep all of them and add nothing else. Check, call and raise narrowing is unchanged; the existing 'nothing left' safety rule is unchanged. The rule applies on both the typical-player and the observed basis and never reads a bot's style or settings (import boundary, original REQ-035.3). Because bots use the same estimateOpponentRanges (BOT_ADVICE, opponentRanges 'actions'), this also changes bot decisions. The golden-spot suite (tests/golden, 120 postflop spots plus preflop and graded examples) must still pass at 100%: every spot whose expected answer moves is re-pinned with a one-line reason and listed in the story document (REQ-114.1). Grading rules (original REQ-038) do not change (REQ-114.2).

## Requirements covered
- REQ-113 (Must): Range model includes bluffs — When the range model narrows an opponent's range for a bet, it shall keep the balanced bluff share of Air hands alongside the classes it keeps today.
- REQ-114 (Must): Advice regression and calling results — When the range model changes, the project shall re-check the golden-spot suite and the grading rules, and an advice-following seat's river calls against bot bets shall break even or better.

Covers: REQ-113, REQ-114

## Notes
Bot decisions change with the narrowing, so the global DoD's Mixed 6-max --check-styles playtest applies; record its figures. callingRange/CONTINUE_CLASSES (how opponents respond to the hero's bet) are not part of this rule. Pot before the bet can be derived from view.actions on that street plus the pot at street start.

Plan key: E02-S01 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the range {KhKd, 8h7h, AhKh, 9h9d, 6h5h, Th9h, QhJh, Ac2c} on the flop Ks 8d 7c, When the opponent bets with P = 3, Then the narrowed range is the 6 Strong, Pair and Draw combos plus QhJh (floor(6 / 4) = 1 Air combo, queen high before ace high), 7 combos; and with P = 6 it keeps no Air (floor(6 / 7) = 0), 6 combos [REQ-113.1, REQ-113.3]
- [ ] #2 Given a turn view where the opponent bet $8 into a $20 pot (P = 2.5 big bets) with 7 Strong, Pair and Draw combos and 4 Air combos in range, When the range is narrowed, Then it keeps the 7 combos plus the 2 Air combos with the lowest showdown value (floor(7 / 3.5) = 2, P used unrounded; rounding P to 3 would wrongly give 1) [REQ-113.1, REQ-113.3]
- [ ] #3 Given the same flop range with P = 1 (a = floor(6 / 2) = 3) but only 2 Air combos, When the opponent bets, Then both Air combos are kept, every Strong, Pair and Draw combo is kept and no other combo is added (8 combos) [REQ-113.4]
- [ ] #4 Given a bet that keeps one Air combo from Air combos Jh5c, Jd3s and Jc3h, When the bluff combo is chosen, Then it is Jc3h (same jack high; second card 3 before 5 leaves Jd3s and Jc3h; suit order clubs < diamonds < hearts < spades on the jack gives Jc before Jd), and the same view narrowed twice, or with the range in a different input order, gives an identical range [REQ-113.3]
- [ ] #5 Given the worked-example range on Ks 8d 7c, When the opponent checks, calls or raises, Then the result is exactly today's: check keeps Pair, Draw and Air; call keeps Pair and Draw; raise keeps Strong and Draw, with no Air added [REQ-113.5]
- [ ] #6 Given the hero holds Ad Qd on Ks 8d 7c and the opponent with the worked-example range bets the flop with P = 3, When the hint is shown, Then its range for that opponent contains QhJh and its equity figure is strictly higher than the same hint computed with every Air combo dropped (today's rule), because Ad Qd is ahead of queen high [REQ-113.1]
- [ ] #7 Given an opponent on the observed basis (at least 30 observed hands, resized start range) who bets the flop, When the range is narrowed, Then the same floor(k / (P + 1)) Air rule applies to the resized range, and the ranges module imports nothing from src/bots or style data [REQ-113.6]
- [ ] #8 Given the golden-spot suite after the change, When npm test runs, Then it passes at 100%, every spot whose expected answer changed carries a one-line re-pin reason, and the list of changed spots (or 'none') is recorded in the story document [REQ-114.1]
- [ ] #9 Given the graded-examples golden file, When it runs after the change, Then every example passes with the grading rules and thresholds (original REQ-038) unchanged, and any grade that moved did so only because the recommended action moved [REQ-114.2]

Definition of Done:
--------------------------------------------------
- [ ] #1 docs/advice/range-model.md: the bet row of the narrowing table and a flop worked example show the balanced Air share; docs/advice/postflop-rules.md 'They never bluff' note amended to say bet ranges include the balanced bluff share [REQ-113.8]
- [ ] #2 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #4 Coverage thresholds from the original baseline still hold
- [ ] #5 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #6 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #7 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #8 No new network requests and no stored data format change [REQ-110.12]
- [ ] #9 CI workflow is green on the story's branch
- [ ] #10 Story documentation is written and published to Backlog.md

