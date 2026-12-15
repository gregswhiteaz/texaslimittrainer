File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.5 - Scare-cards-and-acting-last-raise-bluff-probabilities.md

Task TASK-16.5 - Scare cards and acting last raise bluff probabilities
==================================================

Status: ◒ In Progress
Priority: High
Type: feature
Ordinal: 8000
Assignee: @claude
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-15 09:37 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 5 total):
├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
│  └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
│     └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed]
│  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
│  └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)
└─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [completed]
   └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)

Dependents (4 direct, 8 total):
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
└─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do]
   ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
   ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
   └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want bots to bluff more often in the spots where a bluff is most believable, so that the bluffs I face come in the spots where real players bluff.

REQ-110.7 (v1.3): a scare card on the turn or river (puts three of one suit on the board; makes four ranks within a five-rank window; or is an ace or king higher than every earlier board card) and acting last on the street each multiply a rule's probability by a factor authored in the style file with a justification (REQ-110.6); each factor is at least 1; when both apply they multiply and the result is capped at a probability of 1. Acting last = no live player acts after the bot on that street, whether the bot is checked to or facing a bet (players who folded do not count). Acting last applies to all three rules on every street (c-bet on the flop, semi-bluff bet or raise on the flop or turn, river bluff); the scare card applies only on the turn and river. This story authors TAG's factors; other styles author theirs in their profile stories.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Factors multiply, capped at a probability of 1 (REQ-110.7 v1.2). Acting last per REQ-110.7 v1.3 (Q-23).

Plan key: E01-S05 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a turn card that makes three hearts on the board and a TAG semi-bluff spot with a live player still to act after it, When it decides, Then the probability used is the semi-bluff probability times the authored scare-card factor [REQ-110.7]
- [ ] #2 Given a board 5c 7d 8h and a turn 9s (four ranks within 5-9), and a board Qc 8d 3h with an ace on the turn, When the turn is checked for a scare card, Then both are scare cards; a king on a board that already holds an ace is not [REQ-110.7]
- [ ] #3 Given a flop board, When the bluff probability is computed, Then no scare-card factor is applied [REQ-110.7]
- [ ] #4 Given a flop c-bet spot where the TAG is checked to and no live player acts after it on the flop, When it decides, Then the probability is the c-bet probability times the authored acting-last factor; with one live player still to act after it, Then no acting-last factor is applied [REQ-110.7]
- [ ] #5 Given a turn semi-bluff bet spot on a non-scare turn where the TAG is checked to and the only player after it has folded, When it decides, Then the probability is the semi-bluff probability times the acting-last factor [REQ-110.7]
- [ ] #6 Given a TAG with a Draw hand on the flop facing a single bet with no live player left to act after it, When it decides, Then the semi-bluff raise probability is multiplied by the acting-last factor; with a live player still to act after it, Then it is not [REQ-110.7]
- [ ] #7 Given a river-bluff spot with probability 0.3, a scare-card factor 1.5 and an acting-last factor 2.0, When the TAG is last to act on a scare-card river, Then the probability used is 0.9; and with probability 0.4 and the same factors, Then it is capped at 1.0 [REQ-110.7]
- [ ] #8 Given tag.json, When it is parsed, Then it holds the scare-card and acting-last factors each with a justification of at least 10 words, and a copy missing a justification or with a factor below 1 is rejected [REQ-110.6, REQ-110.7]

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

Implementation Plan:
--------------------------------------------------
1. Add bluffFactors (scare-card 1.5, acting-last 1.3) to tag.json and parse them in style.ts (empty map for other styles)
2. In bluff.ts, detect scare cards (suit, rank-window, A/K over the board) and acting last (no live opponent after the bot), and multiply each rule's probability, capped at 1
3. Extend the independent test oracles (new bluff-factor-oracle.ts; cbet and semi-bluff oracles use it)
4. Acceptance test per rule clause; re-pin sit-and-go-levels replay words 13→26 (TASK-5.4)
5. Record style playtest figures; keep all bands

Full spec: doit/TASK-16.5/spec.md

Implementation Notes:
--------------------------------------------------
Build: bluffFactors (scare-card 1.5, acting-last 1.3) in tag.json/style.ts; isScareCard, actsLast, bluffProbability in bluff.ts; independent bluff-factor oracle; sit-and-go-levels words 13→26 (TASK-5.4). Mixed TAG agg 63.2, HU c-bet 74.9%, river share 10.9%; gate PASS (build #3)

