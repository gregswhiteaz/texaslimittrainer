File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.1 - TAG-bluffs-the-river-with-Air-or-a-missed-draw-when-a-fold-is-likely-enough.md

Task TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 4000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-5
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 2 total):
└─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
   └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]

Dependents (5 direct, 16 total):
├─ TASK-16 - Play against bots that bluff [To Do]
├─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.6 - Playtest CLI reports bluff figures per style [To Do]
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
│  │  ├─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do]
│  │  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  │  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  │  └─ TASK-16.14 - The Calling station never bluffs [To Do]
│  │     ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │     └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  └─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do] (shown above)
├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do] (shown above)
│  │  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do] (shown above)
│  │  └─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do] (shown above)
│  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do] (shown above)
│  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do] (shown above)
│  ├─ TASK-16.11 - Replays reproduce every bot bluff [To Do]
│  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.14 - The Calling station never bluffs [To Do] (shown above)
│  └─ TASK-16.16 - Bots bluff in every game type and table size [To Do]
│     └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
├─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do] (shown above)
│  ├─ TASK-16.11 - Replays reproduce every bot bluff [To Do] (shown above)
│  ├─ TASK-16.14 - The Calling station never bluffs [To Do] (shown above)
│  └─ TASK-16.16 - Bots bluff in every game type and table size [To Do] (shown above)
└─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want TAG bots that sometimes bet the river as a bluff when their opponents are likely enough to fold, so that I face real, math-based river bluffs and learn when to call them down.

REQ-110 river bluff, first bluff rule, TAG only. The bot's value decision is today's move (advice plus style deviations, v1.1.0). On the river, when the value decision is check (no one has bet the river yet), the hand class (range model, original REQ-035.5) is Air or Draw (a missed draw), the bot has at most 2 live opponents, and the estimated fold chance is at least the bet's break-even fold rate, one seeded roll from the bot's generator (botRandom(botDecisionSeed(code, view)), original REQ-028.1) against the river-bluff probability authored in src/bots/styles/tag.json (with a written justification, like existing deviations) decides whether to bet instead (bet when the roll is below the probability). Fold chance = product over live opponents of their fold share: the share of combos in that opponent's current range, narrowed by the bot's typical-player range model (BOT_ADVICE, the E02-S02 river narrowing), that are Air or Draw on the river. Break-even fold rate = bet / (pot + bet). A bluff never replaces a value bet or raise and a bluff rule only ever produces a bet or raise, never a fold or call. The rule reads only the PlayerView and the typical-player range model: no observed statistics, nothing carried between hands (original REQ-029.2, REQ-029.3). Hand class names (Air, Pair, Draw, Strong) are written 'Draw hand' etc.; the random value is the 'seeded roll'.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Likely shape: a bluff step in src/bots after the style's value decision, shared by later rules and styles. Fold shares can reuse estimateOpponentRanges with BOT_ADVICE. Bot behaviour changes: run and record the Mixed 6-max --check-styles playtest (global DoD); TAG bands are tuned in E01-S07. Optionally add a lint/import rule that keeps the bluff code from importing statistics or session modules (REQ-110.9 guard; not an acceptance criterion).

Plan key: E01-S01 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a TAG on the river with Kc9d (Air) or Qh9h with two hearts on the board (missed flush draw), no one has bet the river, 1 live opponent whose narrowed range has a fold share of 0.20, a pot of 4 big bets (break-even fold rate 1 / (4 + 1) = 0.20) and a seeded roll below the authored river-bluff probability, When it decides, Then it bets 1 big bet instead of checking [REQ-110.1, REQ-110.4]
- [ ] #2 Given the same spot with the seeded roll at or above the authored river-bluff probability, or with a Pair or Strong hand whose value decision is check, or on a river where an opponent has already bet, When the TAG decides, Then its move is its value decision [REQ-110.1]
- [ ] #3 Given the bluffing spot with 2 live opponents whose fold shares are 0.5 and 0.4 (fold chance 0.20) and a seeded roll below the probability, When the TAG decides, Then it bets; and with 3 live opponents it makes its value decision whatever the fold shares [REQ-110.3]
- [ ] #4 Given one opponent with fold share 0.19 against a break-even fold rate of 0.20 and a seeded roll below the probability, When the TAG decides, Then it checks [REQ-110.4]
- [ ] #5 Given a river opponent whose range, as the typical-player model narrows it for that opponent's actions this hand, holds 120 combinations (28 Strong, 50 Pair, 12 Draw hands that missed, 30 Air), When the TAG computes that opponent's fold share, Then it is 0.35 ((30 + 12) / 120), and with two such opponents the fold chance is 0.1225 (0.35 x 0.35) [REQ-110.4]
- [ ] #6 Given river spots whose value decision is bet, raise, call or fold, When the TAG decides with any seeded roll, Then a value bet or raise is unchanged and every move that differs from the value decision is a bet or raise, never a fold or call [REQ-110.5]
- [ ] #7 Given tag.json, When it is parsed, Then it holds the river-bluff probability with a justification of at least 10 words, and a copy whose justification is missing is rejected with a StyleValidationError naming the river-bluff rule [REQ-110.6]
- [ ] #8 Given the same river view and the same seeded generator, When the TAG decides once in a fresh session and once after 30 or more observed hands of user statistics and other hands were played, Then both decisions are identical [REQ-110.8, REQ-110.9]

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

