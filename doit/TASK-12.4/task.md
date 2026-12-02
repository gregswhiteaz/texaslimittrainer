File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-12.4 - Delete-all-my-data-after-confirming.md

Task TASK-12.4 - Delete all my data after confirming
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 164000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-25 18:42 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-12 - Tune the trainer
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (8 direct, 70 total):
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
├─ TASK-2.17 - See a first-use message on Home before any session has ended [completed]
│  └─ TASK-2.16 - See a snapshot of my last session on Home and reopen its report [completed]
│     ├─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
│     ├─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
│     │  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│     │  │  ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│     │  │  └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│     │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│     │  │  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│     │  │  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│     │  │  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│     │  │  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│     │  │  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│     │  │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│     │  │  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│     │  │  ├─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│     │  │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│     │  │  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│     │  │  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│     │  │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
│     │  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│     │  │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│     │  └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
│     │     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│     │     └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│     ├─ TASK-10.4 - See my hands played and error rates per 100 hands in the report [completed]
│     │  ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed]
│     │  │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│     │  │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
│     │  │  │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed] (shown above)
│     │  │  │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
│     │  │  │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
│     │  │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │  │  │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
│     │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │  │  └─ TASK-7.15 - Prove advice is identical for identical decisions [completed]
│     │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│     │  │     ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│     │  │     │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │  │     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
│     │  │     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
│     │  │        ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
│     │  │        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│     │  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
│     └─ TASK-10.8 - See my three most costly leaks first [completed]
│        └─ TASK-10.5 - See my postflop leaks with evidence and a one-sentence fix [completed]
│           ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed] (shown above)
│           └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
├─ TASK-4.3 - Keep the action log collapsed or expanded as I left it [completed]
│  └─ TASK-4.1 - Follow every action of the hand in an action log [completed]
│     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
├─ TASK-12.3 - Open Settings over the table without pausing the session [completed]
│  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│  ├─ TASK-3.18 - Play at Realistic bot pace [completed]
│  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│  │  └─ TASK-3.13 - Play at Rapid bot pace [completed]
│  │     └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│  ├─ TASK-4.9 - See my session's playing time and hands-per-hour pace in the header [completed]
│  │  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│  │  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│  └─ TASK-12.2 - Hide opponent style labels at the table [completed]
│     ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│     └─ TASK-12.1 - Open Settings from Home and see the app version [completed]
│        └─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
├─ TASK-12.5 - Choose the default speed for new sessions in Settings [completed]
│  ├─ TASK-2.11 - Choose Rapid or Realistic speed for the session [completed]
│  │  ├─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
│  │  ├─ TASK-3.13 - Play at Rapid bot pace [completed] (shown above)
│  │  └─ TASK-3.18 - Play at Realistic bot pace [completed] (shown above)
│  └─ TASK-12.1 - Open Settings from Home and see the app version [completed] (shown above)
├─ TASK-12.6 - Turn off automatic opening of the Hand Review panel [completed]
│  ├─ TASK-9.7 - See a grade summary badge after each hand when auto-open is off [completed]
│  │  └─ TASK-9.1 - Review each decision of the hand I just played [completed]
│  │     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│  │     └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed] (shown above)
│  └─ TASK-12.3 - Open Settings over the table without pausing the session [completed] (shown above)
├─ TASK-12.7 - Switch to a four-colour deck [completed]
│  ├─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│  └─ TASK-12.3 - Open Settings over the table without pausing the session [completed] (shown above)
└─ TASK-12.8 - Turn bot banter off [completed]
   ├─ TASK-4.2 - See a bot's in-style speech bubble after a table event [completed]
   │  ├─ TASK-3.13 - Play at Rapid bot pace [completed] (shown above)
   │  ├─ TASK-3.18 - Play at Realistic bot pace [completed] (shown above)
   │  └─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed] (shown above)
   └─ TASK-12.1 - Open Settings from Home and see the app version [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-12 - Tune the trainer [To Do]

Description:
--------------------------------------------------
As a learner, I want to delete all stored data after a confirmation, so that I can start my training fresh, knowing nothing was deleted by accident.

Settings 'Your data' section: the text 'Hands, sessions and statistics are stored only in this browser. Clearing browser data deletes them, and there is no backup in this version.' and a 'Reset all data…' button (storyboard). It opens a confirmation dialog stating that all history will be permanently deleted and there is no backup, with Cancel (default focus) and 'Delete everything'. Delete everything removes every stored session (active and paused), hand record, session report, last configuration (Game Config returns to first-use defaults: Cash, 6 players, $4/$8, Mixed, Rapid; E02-S10), settings (back to defaults), and UI preferences such as the action-log collapse state (E04-S02); statistics are derived from hands and reports so they disappear too. Reset is the only deletion path in the app (REQ-052.6). After deletion the app shows Home in its first-use state (E02-S17 message, no snapshot, no Resume session). If Reset is chosen from the Settings overlay at a table, the active session is deleted too (no report is written) and Home opens.

## Requirements covered
- REQ-051 (Should): Reset all data — When the user chooses Reset all data and confirms in a dialog, TLH Trainer shall delete every stored session, hand, report, statistic, paused session and setting.
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-051, REQ-053, REQ-057

## Notes
Delete store contents inside one IndexedDB transaction (or delete the database and recreate it with current schema versions, E13) so a crash mid-reset never leaves half the data.

Plan key: E12-S08 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the Settings screen, When the user chooses 'Reset all data…', Then a dialog opens stating that all history will be permanently deleted and there is no backup [REQ-051.1]
- [ ] #2 Given the reset dialog opens, When it is shown, Then it has exactly the buttons Cancel and 'Delete everything' and Cancel has keyboard focus [REQ-051.2]
- [ ] #3 Given seeded storage with 3 ended sessions, 500 hands, 3 reports, a paused session and changed settings, When the user chooses Cancel (or presses Enter on the default focus), Then the dialog closes and every stored record is byte-identical to before [REQ-051.4, REQ-051.2]
- [ ] #4 Given the same seeded storage, When the user chooses 'Delete everything', Then IndexedDB holds no session, hand record, session report, paused session, last configuration, settings or action-log preference record [REQ-051.3]
- [ ] #5 Given the deletion has completed, When the app shows the next screen, Then Home shows "No sessions yet — start a new game to begin training.", no snapshot and no Resume session [REQ-051.3]
- [ ] #6 Given the deletion has completed, When Settings and Game Config are opened, Then Settings shows Rapid, auto-open on, opponent styles on, four-colour off and banter on, and Game Config shows Cash game, 6 players, $4/$8, Mixed and Rapid [REQ-051.3]
- [ ] #7 Given the Settings overlay is open over an active session at hand 30, When the user confirms 'Delete everything', Then the session and its 29 stored hands are deleted, no report is written and Home opens in its first-use state [REQ-051.3]
- [ ] #8 Given storage seeded with 100,000 hand records across 500 sessions, When Settings is opened and 'Delete everything' is confirmed, Then Settings opens without error and afterwards no hand record remains and Home opens in its first-use state [REQ-053.1, REQ-051.3]
- [ ] #9 Given stored data in every store (hands, sessions, reports, settings, meta), When the user confirms Delete all, Then every store including meta is cleared, so the next launch asks for persistent storage again

Definition of Done:
--------------------------------------------------
- [ ] #1 axe reports zero serious or critical violations on Settings with the reset confirmation dialog open, in Chromium and WebKit [REQ-057.1]
- [ ] #2 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [ ] #4 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [ ] #5 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [ ] #6 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [ ] #7 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [ ] #8 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [ ] #9 No new network requests beyond the app's own files [REQ-058.1]
- [ ] #10 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [ ] #11 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [ ] #12 Story documentation is written and published to Backlog.md
- [ ] #13 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled

Implementation Notes:
--------------------------------------------------
AC added from TASK-13.2 follow-up (doc-144): DB v5 added a meta store holding the persistent-storage result.

