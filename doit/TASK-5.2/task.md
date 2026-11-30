File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-5.2 - Leave-a-busted-bots-seat-empty-for-the-rest-of-the-sit-and-go.md

Task TASK-5.2 - Leave a busted bot's seat empty for the rest of the sit-and-go
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 139000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-24 04:56 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-5 - Play a sit-and-go
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 51 total):
├─ TASK-5.1 - Start a sit-and-go where every player has 1,500 chips [completed]
│  ├─ TASK-1.16 - Move the button and blinds past busted seats [completed]
│  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│  │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │  │     │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │  │     │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │  │     │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │  │     │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │  │     │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │  │     │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│  │  │  └─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│  │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
│  │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  │  ├─ TASK-1.14 - Allow short all-in bets and raises under the half-bet reopening rule [completed]
│  │  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│  │  │  └─ TASK-1.12 - Cap each street at one bet plus three raises [completed]
│  │  │     └─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed] (shown above)
│  │  └─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│  │     ├─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  │     └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed] (shown above)
│  ├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
│  │  └─ TASK-2.3 - Choose the stake for a cash game [completed]
│  │     └─ TASK-2.1 - Start a game from Home through Game Config [completed]
│  │        └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │           ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │           ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │           │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │           └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │              ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │              ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │              │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │              └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │                 ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │                 │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │                 └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│     └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│        ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed] (shown above)
│        ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│        │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│        │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│        │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│        ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
│        │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│        │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│        │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│        │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│        │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│        │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│        │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│        │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│        │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│        ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│        │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│           └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed] (shown above)
└─ TASK-10.6 - See my preflop leaks by position group [completed]
   └─ TASK-10.5 - See my postflop leaks with evidence and a one-sentence fix [completed]
      ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed]
      │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
      │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
      │  │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
      │  │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
      │  │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
      │  │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
      │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
      │  │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
      │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
      │  └─ TASK-7.15 - Prove advice is identical for identical decisions [completed]
      │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
      │     ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
      │     │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
      │     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
      │     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
      │        ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
      │        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
      └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
         ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
         ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
         ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
         └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
            ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
            └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)

Dependents (3 direct, 7 total):
├─ TASK-5 - Play a sit-and-go [To Do]
├─ TASK-5.7 - Finish a sit-and-go by busting or winning all the chips and see my finishing position [To Do]
│  ├─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  ├─ TASK-5.3 - Read every sit-and-go chip amount without a $ sign [To Do]
│  │  └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  ├─ TASK-5.8 - See results when I bust in a sit-and-go with the review open [To Do]
│  │  └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  ├─ TASK-5.9 - See my last sit-and-go's finishing position in the Home snapshot [To Do]
│  │  └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  └─ TASK-5.11 - Leave a sit-and-go early and get my finishing position [To Do]
│     └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
└─ TASK-5.10 - Prove the sit-and-go structure over the 1,000,000-hand invariant run [To Do]
   └─ TASK-5 - Play a sit-and-go [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want busted bots to leave the sit-and-go without being replaced, so that the table shrinks as in a real tournament until one player holds all the chips.

Bot replacement (E06-S08) applies to cash games only. In a sit-and-go a bot whose stack is 0 at the end of a hand leaves and its seat stays empty for the rest of the session; the button and blinds move past empty seats with the E01-S16 rules. The empty seat shows no name, style, stack or cards. Bot banter's 'a new player sits down' event therefore never fires in a sit-and-go. Seats left empty are skipped everywhere positions are counted, including the leak position groups (E10-S12).

## Requirements covered
- REQ-008 (Should): Sit-and-go structure — In a sit-and-go, every player shall start with 1,500 chips, the limits shall rise every 10 hands following the published schedule, and the sit-and-go shall end when one player holds all chips.
- REQ-047 (Should): Leak detection — The app shall report a decision category as a leak when, within the session, the user faced it 8 or more times and 40% or more of those unhinted decisions were graded Minor or Major errors.

Covers: REQ-008, REQ-047

## Notes
Gate the E06-S08 replacement rule on game type rather than duplicating seating logic.

Plan key: E05-S04 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a 6-player sit-and-go in which a bot's stack is 0 at the end of a hand, When the next hand is dealt, Then that seat is empty, no new bot is seated and the hand is dealt to 5 players [REQ-008.4]
- [ ] #2 Given two bots bust in the same hand of a sit-and-go, When the next hand is dealt, Then both seats are empty and no bot has been added [REQ-008.4]
- [ ] #3 Given a sit-and-go with an empty seat, When the Table is shown, Then that seat shows no name, style, stack or card-back marker [REQ-008.4]
- [ ] #4 Given the empty seat is the seat the button would move to, When the next hand is dealt, Then the button and blinds move past the empty seat to occupied seats [REQ-008.4]
- [ ] #5 Given `npm run playtest -- --game sng --size 6 --hands 10000 --seed 42`, When it runs, Then no sit-and-go ever seats a bot after its first hand, each sit-and-go ends when one player holds all 9,000 chips, and zero invariant violations are reported [REQ-008.4]
- [ ] #6 Given a 9-seat sit-and-go in which 3 bots have busted and the user is the seat two after the big blind among the 6 players dealt in, When the user's preflop decision is classified for leaks, Then the empty seats are skipped and the decision falls in the middle position group, as at a 6-player table [REQ-047.6, REQ-008.4]
- [ ] #7 Given a sit-and-go where a seat reached $0 (today the interim 'stopped' step from TASK-3.21), When the next hand is due, Then play continues with that seat empty, the 'stopped' step and sitAndGoStopped interim are removed, no 'Deal next hand' button is left that does nothing, and the stored record is resumable (Home logs no 'Session record could not be read' for it)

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

Implementation Notes:
--------------------------------------------------
AC added from TASK-3.21 follow-up (interim sit-and-go stop, doc-110).

