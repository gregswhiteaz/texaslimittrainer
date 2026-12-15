File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.2 - Playtest-records-whether-each-bot-bet-or-raise-was-value-or-a-bluff-rule.md

Task TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 5000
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

Dependents (3 direct, 10 total):
├─ TASK-16 - Play against bots that bluff [To Do]
├─ TASK-16.6 - Playtest CLI reports bluff figures per style [To Do]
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
│  ├─ TASK-16.9 - The Rock semi-bluffs only by betting [To Do]
│  │  ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│  │  ├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do] (shown above)
│  │  └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
│  └─ TASK-16.14 - The Calling station never bluffs [To Do]
│     ├─ TASK-16 - Play against bots that bluff [To Do] (shown above)
│     └─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do] (shown above)
└─ TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules [To Do] (shown above)

Description:
--------------------------------------------------
As a maintainer tuning bot styles, I want the playtest harness to record which rule made each bot bet or raise, with the inputs that rule used, so that bluff counts, shares and audits can be measured without leaking anything to the player.

REQ-110.11: the playtest harness (src/playtest/runner.ts) keeps a record per bot bet and raise: 'value', 'continuation-bet bluff', 'semi-bluff' or 'river bluff'. This record exists only in the harness: it never reaches the advice engine (recommend/PlayerView), the hand record (CompletedHand, stored history) or the user interface (worker messages, screens). REQ-110.12: stored data format unchanged. Each record also carries what the E01-S11 audit needs: hand number, seat, style, street, the bot's hand class, live-opponent count, bets already made on the street, whether the bot had already checked that street, the bot's value decision, and for pure bluffs the estimated fold chance and the break-even fold rate.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
One way: decideStyle returns the action plus a reason only on a harness-facing entry point; the app worker calls the action-only entry point.

Plan key: E01-S02 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a seeded playtest hand in which a TAG bluffs the river and another bot value-bets the flop, When the harness records the hand, Then the river bet is recorded as 'river bluff' and the flop bet as 'value' [REQ-110.11]
- [ ] #2 Given a seeded 1,000-hand Mixed 6-max playtest, When it finishes, Then the number of harness records equals the number of bot bets and raises in the played hands, each with exactly one of 'value', 'continuation-bet bluff', 'semi-bluff' or 'river bluff' [REQ-110.11]
- [ ] #3 Given a recorded river bluff by a TAG with 2 live opponents, When its harness record is read, Then it holds the hand number, seat, style, street 'river', hand class, live opponents 2, bets already made on the street 0, checked-earlier-this-street false, the value decision 'check', the fold chance and the break-even fold rate; a semi-bluff record holds the same fields with no fold chance [REQ-110.11]
- [ ] #4 Given a hand with a bot bluff played through the app's bot worker, When the hand record, the stored history and every worker message are inspected, Then none contains a bluff-rule or value field, and the PlayerView and advice inputs have no such field [REQ-110.11]
- [ ] #5 Given a hand record saved from a hand with a bot bluff, When it is compared with the v1.1.0 hand record schema, Then the fields and format are identical [REQ-110.12]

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

