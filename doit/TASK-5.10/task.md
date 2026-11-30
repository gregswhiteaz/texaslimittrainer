File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-5.10 - Prove-the-sit-and-go-structure-over-the-1000000-hand-invariant-run.md

Task TASK-5.10 - Prove the sit-and-go structure over the 1,000,000-hand invariant run
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 144000
Created: 2026-11-17 23:04 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-5 - Play a sit-and-go
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2, doc-3

Dependency Graph:
--------------------------------------------------
Depends on (4 direct, 57 total):
├─ TASK-1.17 - Prove the engine with a 1,000,000-hand invariant run [completed]
│  ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│  │  └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│  │     └─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │        │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │        │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │        │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │        │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │        │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │        │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  ├─ TASK-1.13 - Reject illegal actions without changing the game [completed]
│  │  └─ TASK-1.12 - Cap each street at one bet plus three raises [completed]
│  │     └─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
│  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  ├─ TASK-1.14 - Allow short all-in bets and raises under the half-bet reopening rule [completed]
│  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│  │  └─ TASK-1.12 - Cap each street at one bet plus three raises [completed] (shown above)
│  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed] (shown above)
│  └─ TASK-1.16 - Move the button and blinds past busted seats [completed]
│     ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│     ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed] (shown above)
│     ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed] (shown above)
│     ├─ TASK-1.14 - Allow short all-in bets and raises under the half-bet reopening rule [completed] (shown above)
│     └─ TASK-1.15 - Show and muck cards at showdown in casino order [completed] (shown above)
├─ TASK-5.2 - Leave a busted bot's seat empty for the rest of the sit-and-go [completed]
│  ├─ TASK-5.1 - Start a sit-and-go where every player has 1,500 chips [completed]
│  │  ├─ TASK-1.16 - Move the button and blinds past busted seats [completed] (shown above)
│  │  ├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
│  │  │  └─ TASK-2.3 - Choose the stake for a cash game [completed]
│  │  │     └─ TASK-2.1 - Start a game from Home through Game Config [completed]
│  │  │        └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │  │           ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │  │           ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │  │           │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │  │           └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │  │              ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │  │              ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │  │              │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │  │              └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │  │                 ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │  │                 │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │  │                 └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  │  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│  │     └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│  │        ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed] (shown above)
│  │        ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │        │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  │        │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│  │        │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│  │        ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
│  │        │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│  │        │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│  │        │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│  │        │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│  │        │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│  │        │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│  │        │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│  │        │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│  │        │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│  │        ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│  │        │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│  │        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│  │           └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
│  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed] (shown above)
│  └─ TASK-10.6 - See my preflop leaks by position group [completed]
│     └─ TASK-10.5 - See my postflop leaks with evidence and a one-sentence fix [completed]
│        ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed]
│        │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│        │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
│        │  │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
│        │  │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│        │  │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
│        │  │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
│        │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│        │  │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
│        │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│        │  └─ TASK-7.15 - Prove advice is identical for identical decisions [completed]
│        │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│        │     ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│        │     │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│        │     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
│        │     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
│        │        ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
│        │        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│        └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
│           ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│           ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│           ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│           └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
│              ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│              └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
├─ TASK-5.4 - Raise the sit-and-go limits every 10 hands on the published schedule [completed]
│  ├─ TASK-5.1 - Start a sit-and-go where every player has 1,500 chips [completed] (shown above)
│  └─ TASK-7.17 - Add a short-stack note to sit-and-go advice [completed]
│     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│     ├─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed] (shown above)
└─ TASK-6.9 - Prove the engine over 1,000,000 cash hands with every line-up preset [completed]
   ├─ TASK-1.17 - Prove the engine with a 1,000,000-hand invariant run [completed] (shown above)
   └─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-5 - Play a sit-and-go [To Do]

Description:
--------------------------------------------------
As a learner, I want the 1,000,000-hand invariant run to cover real sit-and-gos with every line-up and table size, so that I can trust tournament play as much as cash play.

E01-S17 and E06-S11 prove the engine over 1,000,000 hands for cash games at M2. This story extends the same nightly/on-demand run to sit-and-gos with the real structure (1,500 starting chips, the E05-S02 level schedule, empty seats never refilled per E05-S04): Mixed, Tough and Soft line-ups at every table size 2-10. The run prints hand counts per game type, line-up and size; any invariant violation (REQ-056.1) fails it and prints the replay code.

## Requirements covered
- REQ-008 (Should): Sit-and-go structure — In a sit-and-go, every player shall start with 1,500 chips, the limits shall rise every 10 hands following the published schedule, and the sit-and-go shall end when one player holds all chips.
- REQ-056 (Must): Reliability and invariants — The engine shall complete 1,000,000 headless hands across all table sizes, game types and line-ups with zero invariant violations, and the app shall recover from an unexpected error without losing completed hands.

Covers: REQ-008, REQ-056

## Notes
Reuse the E01-S17 CI job; only the game-type mix and sng structure change.

Plan key: E05-S11 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the nightly or on-demand 1,000,000-hand run, When it completes, Then it has played sit-and-go hands with Mixed, Tough and Soft line-ups at every table size from 2 to 10 alongside the cash hands, prints the hand count per game type, line-up and size, reports zero invariant violations and exits 0 [REQ-056.2]
- [ ] #2 Given the sit-and-go part of that run, When its sit-and-gos are checked, Then each started with 1,500 chips per player, used the level for its hand number, never seated a bot after its first hand and ended when one player held all the chips [REQ-056.2, REQ-008.1, REQ-008.3, REQ-008.4]
- [ ] #3 Given an invariant violation is injected into a sit-and-go hand of the run, When the run reaches it, Then the run fails and prints the replay code and action history of that hand [REQ-056.2]

Definition of Done:
--------------------------------------------------
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [ ] #3 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [ ] #4 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [ ] #5 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [ ] #6 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [ ] #7 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [ ] #8 No new network requests beyond the app's own files [REQ-058.1]
- [ ] #9 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [ ] #10 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [ ] #11 Story documentation is written and published to Backlog.md
- [ ] #12 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled

