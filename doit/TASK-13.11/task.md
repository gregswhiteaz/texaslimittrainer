File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-13.11 - Prove-every-screen-passes-automated-accessibility-checks.md

Task TASK-13.11 - Prove every screen passes automated accessibility checks
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 130000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-12-02 04:14 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-13 - Rely on a private offline app
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (14 direct, 69 total):
├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
│  └─ TASK-2.3 - Choose the stake for a cash game [completed]
│     └─ TASK-2.1 - Start a game from Home through Game Config [completed]
│        └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│           ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│           │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│           │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│           │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│           │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│           │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│           │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│           ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│           │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│           └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│              ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│              │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│              ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│              │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│              └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│                 ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│                 │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│                 └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
├─ TASK-2.6 - Resume a paused session from Home [completed]
│  ├─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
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
├─ TASK-2.12 - See a branded splash while the app loads [completed]
│  └─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
├─ TASK-2.16 - See a snapshot of my last session on Home and reopen its report [completed]
│  ├─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
│  ├─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
│  │  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│  │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  │  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│  │  └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
│  │     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│  │     └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│  ├─ TASK-10.4 - See my hands played and error rates per 100 hands in the report [completed]
│  │  ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed]
│  │  │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  │  │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
│  │  │  │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
│  │  │  │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  │  │  │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
│  │  │  │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
│  │  │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│  │  │  │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
│  │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│  │  │  └─ TASK-7.15 - Prove advice is identical for identical decisions [completed]
│  │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │  │     ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│  │  │     │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│  │  │     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
│  │  │     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
│  │  │        ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
│  │  │        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│  │  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
│  └─ TASK-10.8 - See my three most costly leaks first [completed]
│     └─ TASK-10.5 - See my postflop leaks with evidence and a one-sentence fix [completed]
│        ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed] (shown above)
│        └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
├─ TASK-2.17 - See a first-use message on Home before any session has ended [completed]
│  └─ TASK-2.16 - See a snapshot of my last session on Home and reopen its report [completed] (shown above)
├─ TASK-3.11 - Rebuy or leave when my stack runs out [completed] (shown above)
├─ TASK-8.1 - Ask for a hint and see the recommended action with its numbers and reason [completed]
│  ├─ TASK-3.2 - Choose only legal actions with their exact amounts [completed]
│  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│  ├─ TASK-3.6 - Keep the table responsive while bots and advice compute [completed]
│  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
│  └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed] (shown above)
├─ TASK-9.1 - Review each decision of the hand I just played [completed]
│  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│  └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed] (shown above)
├─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
├─ TASK-10.2 - Leave the table in the middle of a hand [completed]
│  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
├─ TASK-13.1 - Return Home from an unexpected error without losing completed hands [completed]
│  ├─ TASK-2.6 - Resume a paused session from Home [completed] (shown above)
│  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
├─ TASK-13.3 - Stop dealing when the last hand could not be saved [completed]
│  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
├─ TASK-13.7 - Keep my old data intact when a migration fails [completed]
│  └─ TASK-13.6 - Migrate my stored data in order when a new version changes the schema [completed]
│     ├─ TASK-2.10 - Pre-fill Game Config from my last session [completed]
│     │  ├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed] (shown above)
│     │  └─ TASK-2.8 - Change the style of one bot seat [completed]
│     │     └─ TASK-2.5 - Choose a line-up preset for the bots [completed]
│     │        ├─ TASK-2.2 - Choose how many players sit at the table [completed]
│     │        │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
│     │        │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│     │        │  ├─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
│     │        │  └─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed] (shown above)
│     │        └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│     ├─ TASK-2.12 - See a branded splash while the app loads [completed] (shown above)
│     ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│     ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│     ├─ TASK-4.3 - Keep the action log collapsed or expanded as I left it [completed]
│     │  └─ TASK-4.1 - Follow every action of the hand in an action log [completed]
│     │     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│     └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
└─ TASK-13.8 - Get new versions at the next launch, never mid-session [completed]
   ├─ TASK-13.4 - Use every screen offline after the first visit [completed]
   │  ├─ TASK-8.1 - Ask for a hint and see the recommended action with its numbers and reason [completed] (shown above)
   │  ├─ TASK-9.1 - Review each decision of the hand I just played [completed] (shown above)
   │  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
   └─ TASK-13.6 - Migrate my stored data in order when a new version changes the schema [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-13 - Rely on a private offline app [To Do]

Description:
--------------------------------------------------
As a learner, I want every screen to pass automated accessibility checks, so that I can read and operate the trainer comfortably during long sessions.

A Playwright + axe suite in `npm run e2e` (so CI fails on any violation) runs in Chromium and WebKit over the screens and states built in earlier waves and in this epic, enumerated in AC1-AC3. Statistics (E11-S01), Settings (E12-S01), the Settings overlay (E12-S03), the reset dialog (E12-S08), the storage warning (E12-S09) and sit-and-go screens (E05) are in the same wave: each owning story carries its own axe check (global DoD and story DoD), and once they exist the suite's route list picks them up. The same sweep extends the no-real-money check of E02 to the screens and dialogs it visits.

## Requirements covered
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.
- REQ-061 (Should): Legal and content — TLH Trainer shall use play money only and shall contain only strategy text and data written for this project.

Covers: REQ-057, REQ-061

## Notes
Add each same-wave screen (Statistics, Settings, sit-and-go) to the suite's route list when it lands; their pass/fail is owned by their stories.

Plan key: E13-S12 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given Splash (loading and load error), Home (first use, with last-session snapshot, with Resume session, with update notice) and Game Config (Cash game and Sit-and-go selected), When axe runs in Chromium and WebKit, Then it reports zero serious or critical violations [REQ-057.1]
- [ ] #2 Given the Table on the user's turn, with the hint card open, with the Hand Review panel open, with the rebuy dialog after busting, with the Leave-mid-hand dialog and with the last-hand-not-saved message, When axe runs in Chromium and WebKit, Then it reports zero serious or critical violations [REQ-057.1]
- [ ] #3 Given the Session Report, the unexpected-error screen and the migration-error screen, When axe runs in Chromium and WebKit, Then it reports zero serious or critical violations [REQ-057.1]
- [ ] #4 Given a screen with a deliberately unlabelled button in a test build, When the accessibility suite runs, Then it fails naming the screen and the rule [REQ-057.1]
- [ ] #5 Given the accessibility suite is part of `npm run e2e`, When CI runs on a push, Then a serious or critical violation fails the workflow [REQ-057.1]
- [ ] #6 Given every screen and dialog listed in AC1-AC3, When its text and controls are inspected, Then none offers a deposit, payment, purchase, cash-out, wager of real money or real-money conversion [REQ-061.1]
- [ ] #7 Given the all-screens accessibility run, When it scans the Table screen, Then it includes the state with the Hand Review panel open and the state after Close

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
AC added from TASK-9.1 follow-up (doc-26).

Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. (Unblocked transitively via TASK-13.4.)

