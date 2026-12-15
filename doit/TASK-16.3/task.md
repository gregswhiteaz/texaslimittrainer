File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.3 - TAG-makes-continuation-bet-bluffs-on-the-flop-with-Air.md

Task TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 6000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-5
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 3 total):
├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
│  └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
│     └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
└─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)

Dependents (7 direct, 12 total):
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
├─ TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength [To Do] (shown above)
├─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [To Do] (shown above)
├─ TASK-16.11 - Replays reproduce every bot bluff [To Do]
│  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
├─ TASK-16.14 - The Calling station never bluffs [To Do]
│  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
└─ TASK-16.16 - Bots bluff in every game type and table size [To Do]
   └─ TASK-16 - Play against bots that bluff [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want TAG bots that sometimes continuation-bet the flop with Air after raising before the flop, so that I learn to defend against c-bets instead of folding every flop I miss.

REQ-110.1 continuation-bet bluff: flop; the bot made the last preflop raise; no one has bet the flop yet; hand class Air; value decision check. Conditions shared with the river rule: at most 2 live opponents (REQ-110.3), fold chance (product of opponents' fold shares, the share of Air combos in each opponent's range narrowed by the typical-player model; E02-S01 flop narrowing) at least the break-even fold rate bet / (pot + bet) (REQ-110.4), a seeded roll against the c-bet probability authored in tag.json with a justification (REQ-110.6, REQ-110.8).

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Bot behaviour changes: run and record the Mixed 6-max --check-styles playtest.

Plan key: E01-S03 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a TAG that made the last preflop raise, holding Air on the flop with no flop bet yet, 1 live opponent with fold share 0.17, a pot of 5 small bets (break-even fold rate 1 / 6 = 0.167) and a seeded roll below the authored c-bet probability, When it decides, Then it bets instead of checking [REQ-110.1, REQ-110.4]
- [ ] #2 Given the same flop but the TAG only called preflop, or another player re-raised after its raise, When it decides with any seeded roll, Then it makes no continuation-bet bluff [REQ-110.1]
- [ ] #3 Given the TAG was the last preflop raiser and an opponent has already bet the flop, When it decides with Air, Then the c-bet rule does not apply and its move is its value decision [REQ-110.1]
- [ ] #4 Given the c-bet spot with a Draw hand or a Pair hand whose value decision is check, When the TAG decides, Then the c-bet rule is not used [REQ-110.1]
- [ ] #5 Given the c-bet spot with fold share 0.16 against a break-even fold rate of 0.167 and a seeded roll below the probability, When the TAG decides, Then it checks [REQ-110.4]
- [ ] #6 Given a flop opponent whose range, as the typical-player model narrows it for that opponent's actions this hand, holds 100 combinations (15 Strong, 40 Pair, 25 Draw, 20 Air), When the TAG computes that opponent's fold share, Then it is 0.20 (20 / 100): on the flop only Air counts, not Draw [REQ-110.4]
- [ ] #7 Given the c-bet spot with 3 live opponents, When the TAG decides, Then its move is its value decision; and with 2 live opponents whose fold shares are 0.5 and 0.4 (fold chance 0.20, above the break-even fold rate 0.167) and a seeded roll below the c-bet probability, Then it bets [REQ-110.3]
- [ ] #8 Given tag.json, When it is parsed, Then it holds the c-bet probability with a justification of at least 10 words, and a copy without one is rejected [REQ-110.6]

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

