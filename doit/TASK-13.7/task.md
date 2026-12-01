File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-13.7 - Keep-my-old-data-intact-when-a-migration-fails.md

Task TASK-13.7 - Keep my old data intact when a migration fails
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 128000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-12-01 02:10 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-13 - Rely on a private offline app
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 45 total):
└─ TASK-13.6 - Migrate my stored data in order when a new version changes the schema [completed]
   ├─ TASK-2.10 - Pre-fill Game Config from my last session [completed]
   │  ├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
   │  │  └─ TASK-2.3 - Choose the stake for a cash game [completed]
   │  │     └─ TASK-2.1 - Start a game from Home through Game Config [completed]
   │  │        └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │  │           ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │  │           │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │  │           │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │  │           │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │  │           │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │  │           │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │  │           │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  │           ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │  │           │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │  │           └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │  │              ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │  │              │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │  │              ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │  │              │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │  │              └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │  │                 ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │  │                 │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │  │                 └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │  └─ TASK-2.8 - Change the style of one bot seat [completed]
   │     └─ TASK-2.5 - Choose a line-up preset for the bots [completed]
   │        ├─ TASK-2.2 - Choose how many players sit at the table [completed]
   │        │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
   │        │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
   │        │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
   │        │  │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │        │  ├─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
   │        │  └─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
   │        │     └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │        └─ TASK-6.7 - Record an edited line-up as Custom [completed]
   │           └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
   │              ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
   │              │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
   │              │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
   │              │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
   │              ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
   │              │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │              └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
   │                 └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   ├─ TASK-2.12 - See a branded splash while the app loads [completed]
   │  └─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
   ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
   │  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
   │  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
   │  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
   │  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
   │  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
   │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
   │  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
   │  │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
   │  │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
   │  ├─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
   │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
   │  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
   │  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
   │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
   ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
   │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
   ├─ TASK-4.3 - Keep the action log collapsed or expanded as I left it [completed]
   │  └─ TASK-4.1 - Follow every action of the hand in an action log [completed]
   │     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
   └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
      ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
      ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
      ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
      └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
         ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
         └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-13 - Rely on a private offline app [To Do]
└─ TASK-13.11 - Prove every screen passes automated accessibility checks [To Do]
   └─ TASK-13 - Rely on a private offline app [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want my existing data left untouched when a migration fails, so that a broken update never destroys my history and can be fixed by the next version.

If any migration step throws, the whole migration is rolled back so stored data stays exactly as it was before the launch, and instead of Home the app shows an error naming the failing version step (e.g. 'Could not update your data from version 2 to 3'). Home is not shown and no session can start, so nothing writes to the old data. A later build with a fixed migration migrates the same data normally.

## Requirements covered
- REQ-054 (Should): Data versioning and migration — The stored data shall carry a schema version, and when a new app version changes the schema it shall migrate existing data without loss before showing Home.

Covers: REQ-054

Plan key: E13-S05 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given version 1 data and a test build whose step 2→3 throws, When the app is launched, Then an error stating the failing step from version 2 to version 3 is shown and Home is not shown [REQ-054.3]
- [ ] #2 Given that failed launch, When the stored data is read, Then every store is byte-identical to the version 1 data before the launch and records version 1 [REQ-054.3]
- [ ] #3 Given that failed launch, When the same data is opened by a test build with a working step 2→3, Then migration completes to version 3 and Home opens [REQ-054.3]
- [ ] #4 Given the migration error screen, When it is checked, Then it offers no control that starts a session or writes data [REQ-054.3]
- [ ] #5 Given a migration step throws or a record rewrite fails during the upgrade, When the upgrade aborts, Then the failing step (from->to) and its error are logged and available to the error screen (not swallowed as a generic AbortError)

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
AC added from TASK-13.6 follow-up (migrations.ts:75/:103 swallow step errors)

