File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-2.13 - Sit-at-a-random-seat-with-a-random-starting-button.md

Task TASK-2.13 - Sit at a random seat with a random starting button
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 116000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-18 23:20 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-2 - Launch and set up a session
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 26 total):
└─ TASK-2.5 - Choose a line-up preset for the bots [completed]
   ├─ TASK-2.2 - Choose how many players sit at the table [completed]
   │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
   │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
   │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │  │     │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │  │     │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │  │     │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │  │     │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │  │     │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │  │     │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  ├─ TASK-2.1 - Start a game from Home through Game Config [completed]
   │  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │  │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │  │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │  │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │  │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │  │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
   │  │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │  │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │  │           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │  │           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │  │           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │  └─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
   │     └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   └─ TASK-6.7 - Record an edited line-up as Custom [completed]
      └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
         ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
         │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
         │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
         │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
         ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
         │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
         └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
            └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-2 - Launch and set up a session [To Do]

Description:
--------------------------------------------------
As a learner, I want each session to start from a randomly drawn table position, so that I practise from every position.

When a session starts, the user's seat is drawn uniformly from all seats and the starting dealer button seat is drawn uniformly from all seats, independently. Bots fill the other seats in order (E06-S06). The user is always drawn at the bottom centre of the Table (E03-S01). Game Config shows "You: seat chosen at random each session" (storyboard). Use crypto randomness in the app and a seeded generator in tests.

## Requirements covered
- REQ-010 (Should): User seat and starting dealer button — When a session starts, TLH Trainer shall seat the user at a seat chosen at random and place the dealer button at a seat chosen at random.

Covers: REQ-010

Plan key: E02-S13 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given 1,000 seeded session starts at each of 2, 6 and 10 players, When the user's seat is tabulated, Then each seat receives the user 1/n of the time within 3 percentage points [REQ-010.1]
- [ ] #2 Given 1,000 seeded session starts at each of 2, 6 and 10 players, When the starting button seat is tabulated, Then each seat receives the button 1/n of the time within 3 percentage points [REQ-010.2]
- [ ] #3 Given a 6-player session started with the user drawn at seat 4 and the button at seat 2, When the first hand is dealt, Then the user is drawn at the bottom centre, the button marker is at seat 2 and seats 3 and 4 post the blinds [REQ-010.1, REQ-010.2, REQ-010.3]
- [ ] #4 Given a session starts, When seats are assigned, Then userSeat and button are drawn for that session and written to SessionConfig, and Game Config's 'You — Seat 5' row is replaced by the storyboard's random-seat text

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
AC added from TASK-2.1 follow-up (doc-23).

