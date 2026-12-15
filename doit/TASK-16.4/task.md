File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.4 - TAG-semi-bluffs-draws-on-the-flop-and-turn.md

Task TASK-16.4 - TAG semi-bluffs draws on the flop and turn
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 7000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-5
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 3 total):
└─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
   └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
      └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]

Dependents (5 direct, 12 total):
├─ TASK-16 - Play against bots that bluff [To Do]
├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.12 - TAG pure bluffs pay for themselves [To Do]
│  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do]
│  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do]
│  │     └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  ├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do]
│  │  │  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  └─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do]
│     ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│     ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│     └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
├─ TASK-16.11 - Replays reproduce every bot bluff [To Do]
│  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
├─ TASK-16.14 - The Calling station never bluffs [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
└─ TASK-16.16 - Bots bluff in every game type and table size [To Do]
   └─ TASK-16 - Play against bots that bluff [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want TAG bots that sometimes semi-bluff their draws before the river, so that I learn that aggression on draw-heavy boards is not always a made hand.

REQ-110.1 semi-bluff: flop or turn; hand class Draw; a bet when no one has bet the street or a raise of a single bet; value decision check, call or fold. No fold-chance condition (REQ-110.4). At most 2 live opponents (REQ-110.3). REQ-110.2: no check-raise bluffs — once the bot has checked on a street it never bets or raises as a bluff later on that street (any rule). Probability authored in tag.json with justification (REQ-110.6), decided by a seeded roll from the bot's generator.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Bot behaviour changes: run and record the Mixed 6-max --check-styles playtest.

Plan key: E01-S04 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a TAG with a flush draw on the flop, no one has bet, value decision check, 1 live opponent and a seeded roll below the authored semi-bluff probability, When it decides, Then it bets [REQ-110.1]
- [ ] #2 Given a TAG with an open-ended straight draw on the turn facing a single bet, value decision call or fold, and a seeded roll below the probability, When it decides, Then it raises [REQ-110.1]
- [ ] #3 Given a TAG with a Draw hand on the turn facing a bet and a raise (two bets), When it decides with any seeded roll, Then the semi-bluff rule does not apply and its move is its value decision [REQ-110.1]
- [ ] #4 Given a TAG with Air facing no bet on the turn, or a Draw hand on the river, When it decides, Then the semi-bluff rule is not used [REQ-110.1]
- [ ] #5 Given a semi-bluff spot where every opponent's narrowed range has fold share 0, When the TAG decides with a seeded roll below the probability, Then it still bets or raises [REQ-110.4]
- [ ] #6 Given a TAG that checked the flop with a Draw hand and an opponent then bets, When it acts again on that flop with any seeded roll, Then it never raises as a bluff, and on the turn the semi-bluff rule applies again [REQ-110.2]
- [ ] #7 Given a semi-bluff spot with 3 live opponents, When the TAG decides, Then its move is its value decision [REQ-110.3]
- [ ] #8 Given tag.json, When it is parsed, Then it holds the semi-bluff probability with a justification of at least 10 words, and a copy without one is rejected [REQ-110.6]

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

