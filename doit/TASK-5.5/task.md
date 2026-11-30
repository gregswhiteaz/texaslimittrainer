File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-5.5 - See-the-current-level-its-limits-and-hands-to-the-next-level-in-the-header.md

Task TASK-5.5 - See the current level, its limits and hands to the next level in the header
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 145000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-30 13:24 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-5 - Play a sit-and-go
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 42 total):
├─ TASK-2.6 - Resume a paused session from Home [completed]
│  ├─ TASK-2.1 - Start a game from Home through Game Config [completed]
│  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │     │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │     │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │     │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │     │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │     │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │     │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│     └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│        ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│        │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│        │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│        │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│        │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│        │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│        │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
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
├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
└─ TASK-5.4 - Raise the sit-and-go limits every 10 hands on the published schedule [completed]
   ├─ TASK-5.1 - Start a sit-and-go where every player has 1,500 chips [completed]
   │  ├─ TASK-1.16 - Move the button and blinds past busted seats [completed]
   │  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
   │  │  ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed] (shown above)
   │  │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
   │  │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
   │  │  ├─ TASK-1.14 - Allow short all-in bets and raises under the half-bet reopening rule [completed]
   │  │  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
   │  │  │  └─ TASK-1.12 - Cap each street at one bet plus three raises [completed]
   │  │  │     └─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed] (shown above)
   │  │  └─ TASK-1.15 - Show and muck cards at showdown in casino order [completed] (shown above)
   │  ├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
   │  │  └─ TASK-2.3 - Choose the stake for a cash game [completed]
   │  │     └─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
   │  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
   └─ TASK-7.17 - Add a short-stack note to sit-and-go advice [completed]
      ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
      ├─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
      └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
         └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-5 - Play a sit-and-go [To Do]
└─ TASK-5.6 - See the level on Home's Resume entry for a paused sit-and-go [To Do]
   └─ TASK-5 - Play a sit-and-go [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to see the current level, its limits and how many hands remain until the limits rise, so that I can plan for the next increase in limits.

In a sit-and-go the Table header (E03-S03) shows the level, its limits and the hands remaining in place of the stake, e.g. 'Sit-and-go · 6 players · Level 3 · 40/80 · 7 hands to next level · Hand #24'. Hands remaining counts the hands of the current level not yet completed, including the hand in progress (hand 21 shows 10, hand 30 shows 1). From level 10 onward (hand 91 and later) the header reads 'Level 10 (final)' with no countdown. Resume (E02-S08) restores the level and hands remaining from the stored session state (E03-S11).

## Requirements covered
- REQ-004 (Must): Pause, resume and end a session — When the user goes Home or closes the app during a session, TLH Trainer shall keep that session as a paused session that can be resumed at the start of the next hand; when the user chooses Leave table, it shall end the session and open the Session Report.
- REQ-008 (Should): Sit-and-go structure — In a sit-and-go, every player shall start with 1,500 chips, the limits shall rise every 10 hands following the published schedule, and the sit-and-go shall end when one player holds all chips.

Covers: REQ-004, REQ-008

## Notes
The header also holds the session clock (E04-S09); keep the level text readable at 1280 x 720.

Plan key: E05-S03 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given hand 24 of a 6-player sit-and-go is in progress, When the Table is shown, Then the header reads 'Sit-and-go', '6 players', 'Level 3', '40/80', '7 hands to next level' and 'Hand #24' and shows no stake [REQ-008.8]
- [ ] #2 Given hand 30 is in progress, When the header is shown, Then it reads '1 hand to next level'; and When hand 31 is dealt, Then it reads 'Level 4', '60/120' and '10 hands to next level' [REQ-008.8, REQ-008.3]
- [ ] #3 Given hand 91 or any later hand is in progress, When the header is shown, Then it reads 'Level 10 (final)' and '600/1,200' and shows no hands-to-next-level count [REQ-008.12, REQ-008.8]
- [ ] #4 Given a 6-player sit-and-go paused after hand 24 completed, When it is resumed, Then the next hand is #25 at Level 3 with limits 40/80, the header reads '6 hands to next level' and every stack equals its value at the end of hand 24 [REQ-008.3, REQ-004.3]
- [ ] #5 Given hand 30 was in progress after 29 completed hands when the app was closed, When the session is resumed, Then the next hand is #30 at Level 3 and hand 31 is the first hand at Level 4 [REQ-008.3]
- [ ] #6 Given hand 10 of a sit-and-go has just completed and hand 11 is not yet dealt, When the header is shown between hands, Then it already reads 'Level 2' and '30/60' (nextHand sets the next hand's stakes; currently untested per TASK-5.4 judge J-1-02)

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
AC#6 added from TASK-5.4 follow-up (J-1-02)

