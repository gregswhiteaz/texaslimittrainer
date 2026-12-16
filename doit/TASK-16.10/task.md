File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.10 - Playtest-audit-checks-every-recorded-bluff-against-the-bluff-rules.md

Task TASK-16.10 - Playtest audit checks every recorded bluff against the bluff rules
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 13000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-15 10:11 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 9 total):
├─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [completed]
│  └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
│     └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
│        └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
└─ TASK-16.8 - The Maniac bluffs with up to 3 opponents instead of betting any hand [completed]
   ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed]
   │  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
   │  └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)
   ├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [completed]
   │  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
   │  ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed] (shown above)
   │  └─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [completed]
   │     └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
   └─ TASK-16.6 - Playtest CLI reports bluff figures per style [completed]
      └─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-16 - Play against bots that bluff [To Do]

Description:
--------------------------------------------------
As a maintainer tuning bot styles, I want the playtest to audit every recorded bluff against the bluff-rule conditions, so that I can prove bots bluff only where the rules allow.

REQ-110 fit criterion / G-2: a seeded 100,000-hand Mixed 6-max playtest audit finds 100% of recorded bluffs meeting REQ-110.1-.5. For each recorded bluff the audit reads the E01-S02 harness record (hand class, live opponents, bets on the street, checked-earlier flag, value decision, fold chance, break-even fold rate) and recomputes from the hand log what it can (street and bluff type, last preflop raiser, bets already made on the street, live opponents, whether the bot had already checked that street, hand class from the bot's cards and board), failing on any mismatch. It then checks: live opponents at most 2 (3 for the Maniac), the rule's street and hand-class conditions, no earlier check on the street, fold chance at least the break-even fold rate for pure bluffs, and a value decision of check, call or fold. It fails with the hand number and the broken condition.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

Plan key: E01-S11 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the Mixed 6-max 100,000-hand playtest with the audit, When it finishes, Then it reports the number of audited bluffs and 0 violations, and exits 0 [REQ-110.1, REQ-110.3, REQ-110.4]
- [ ] #2 Given an injected recorded river bluff by a TAG with 3 live opponents, or a c-bet bluff with a Pair hand, When the audit runs, Then it exits 1 naming the hand number and the broken condition [REQ-110.1, REQ-110.3]
- [ ] #3 Given an injected recorded pure bluff whose fold chance was below its break-even fold rate, When the audit runs, Then it exits 1 naming the fold-chance condition [REQ-110.4]
- [ ] #4 Given an injected recorded bluff on a street where the bot had already checked, When the audit runs, Then it exits 1 naming the check-raise condition [REQ-110.2]
- [ ] #5 Given an injected recorded bluff whose value decision was a bet, or a bluff-rule decision that was a fold or call, When the audit runs, Then it exits 1 naming the value-decision condition [REQ-110.5]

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

Implementation Notes:
--------------------------------------------------
From TASK-16.5 (doc-314): bluff traces and bet records don't record which bluff factors (scare card, acting last) fired. If this audit needs per-factor figures, add a factors field.

