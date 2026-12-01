File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-4.9 - See-my-sessions-playing-time-and-hands-per-hour-pace-in-the-header.md

Task TASK-4.9 - See my session's playing time and hands-per-hour pace in the header
==================================================

Status: ○ To Do
Priority: Low
Type: feature
Ordinal: 137000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-4 - Follow the action at a glance
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 30 total):
├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
└─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
   └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
      ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
      │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
      │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
      │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
      │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
      │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
      │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
      ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
      │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
      ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
      │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
      │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
      │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
      │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
      │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
      │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
      │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
      │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
      │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
      ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
      │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
      └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
         └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)

Dependents (3 direct, 9 total):
├─ TASK-4 - Follow the action at a glance [To Do]
├─ TASK-10.11 - See my playing time and hands per hour in the report [To Do]
│  └─ TASK-10 - Read the session report [To Do]
└─ TASK-12.3 - Open Settings over the table without pausing the session [To Do]
   ├─ TASK-12 - Tune the trainer [To Do]
   ├─ TASK-12.4 - Delete all my data after confirming [To Do]
   │  └─ TASK-12 - Tune the trainer [To Do] (shown above)
   ├─ TASK-12.6 - Turn off automatic opening of the Hand Review panel [To Do]
   │  ├─ TASK-12 - Tune the trainer [To Do] (shown above)
   │  └─ TASK-12.4 - Delete all my data after confirming [To Do] (shown above)
   ├─ TASK-12.7 - Switch to a four-colour deck [To Do]
   │  ├─ TASK-12 - Tune the trainer [To Do] (shown above)
   │  └─ TASK-12.4 - Delete all my data after confirming [To Do] (shown above)
   └─ TASK-12.9 - Warn me in Settings when the browser can clear my history [To Do]
      └─ TASK-12 - Tune the trainer [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want to see my session's elapsed playing time with its hands-per-hour pace, so that I can see my progress toward 200 hands an hour (G-5).

The Table header (E03-S03) shows the session's elapsed playing time and hands-per-hour pace. Elapsed time counts only time spent at the table, excluding time while the session is paused (app closed or user went Home, REQ-004). Elapsed time is stored with the session state (E03-S11) so a resumed session continues from it (resume flow is E02). Pace = hands completed / elapsed hours, shown once 10 hands are complete. The Session Report total (REQ-072.3) is E10 and reads the stored elapsed time.

## Requirements covered
- REQ-072 (Could): Session clock and pace — The Table header shall show the session's elapsed playing time and its hands-per-hour pace.

Covers: REQ-072

## Notes
Use a monotonic clock while the table is shown; persist elapsed milliseconds after each hand and when the app is hidden/closed.

Plan key: E04-S09 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a new session, When 5 minutes pass at the table, Then the header shows an elapsed time of 5 minutes [REQ-072.1]
- [ ] #2 Given a session with 20 minutes of elapsed playing time at the end of hand 30, When the app is closed for 2 hours and the session is resumed, Then the header shows an elapsed time of 20 minutes, not 2 hours 20 minutes [REQ-072.1]
- [ ] #3 Given a session at the end of hand 30, When the stored session is read, Then it holds the elapsed playing time at that moment [REQ-072.1]
- [ ] #4 Given 9 hands are complete, When the header is shown, Then no hands-per-hour value is shown [REQ-072.2]
- [ ] #5 Given 10 hands completed in an elapsed time of 5 minutes, When the header is shown, Then it shows a pace of 120 hands per hour [REQ-072.2]
- [ ] #6 Given 50 hands completed in 15 minutes of play before a 1-hour pause and 15 minutes after it, When the header is shown, Then it shows a pace of 100 hands per hour [REQ-072.1, REQ-072.2]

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

