File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-13.10 - Keep-every-screen-within-its-time-limits-with-100000-stored-hands.md

Task TASK-13.10 - Keep every screen within its time limits with 100,000 stored hands
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 115000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-12-02 04:14 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-13 - Rely on a private offline app
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (6 direct, 53 total):
├─ TASK-3.6 - Keep the table responsive while bots and advice compute [completed]
│  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│     │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│     │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│     │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│     │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│     │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│     │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
├─ TASK-6.13 - Compute every bot decision within 100 ms [completed]
│  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
├─ TASK-8.3 - Get the hint card within one second [completed]
│  └─ TASK-8.1 - Ask for a hint and see the recommended action with its numbers and reason [completed]
│     ├─ TASK-3.2 - Choose only legal actions with their exact amounts [completed]
│     │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│     ├─ TASK-3.6 - Keep the table responsive while bots and advice compute [completed] (shown above)
│     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
│     │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
│     │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│     │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
│     │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
│     │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
│     │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
│        ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
│        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│           └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
├─ TASK-9.8 - Get the review panel within one second of the hand ending [completed]
│  └─ TASK-9.3 - See the numbers and reason behind each reviewed decision [completed]
│     ├─ TASK-3.6 - Keep the table responsive while bots and advice compute [completed] (shown above)
│     ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed]
│     │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│     │  │  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│     │  │  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│     │  │  │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│     │  │  │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│     │  │  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│     │  │  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│     │  │  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│     │  │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│     │  │  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│     │  │  │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│     │  │  │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│     │  │  ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
│     │  │  │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed] (shown above)
│     │  │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│     │  │  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│     │  │  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│     │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
│     │  └─ TASK-7.15 - Prove advice is identical for identical decisions [completed]
│     │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│     │     ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│     │     │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
│     │     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed] (shown above)
│     └─ TASK-9.1 - Review each decision of the hand I just played [completed]
│        ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│        └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed] (shown above)
├─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
│  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│  │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
│     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│     └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
└─ TASK-13.9 - Reach Home within 3 seconds on a repeat launch [completed]
   ├─ TASK-2.12 - See a branded splash while the app loads [completed]
   │  └─ TASK-2.1 - Start a game from Home through Game Config [completed]
   │     └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
   └─ TASK-13.4 - Use every screen offline after the first visit [completed]
      ├─ TASK-8.1 - Ask for a hint and see the recommended action with its numbers and reason [completed] (shown above)
      ├─ TASK-9.1 - Review each decision of the hand I just played [completed] (shown above)
      └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-13 - Rely on a private offline app [To Do]

Description:
--------------------------------------------------
As a learner, I want every screen to stay responsive after 100,000 stored hands, so that years of practice never make the trainer slow or unusable.

Seed IndexedDB with 100,000 hand records (with sessions and reports) and verify the screens built in earlier waves still open and the REQ-055 limits hold (p95 over 200 samples on the reference machine): hint card <= 1.0 s, Hand Review panel <= 1.0 s, bot decision <= 100 ms, no frame over 100 ms during advice computation; launch to Home <= 3 s is E13-S10. Statistics with 100,000 hands (<= 2 s) is measured only in E11-S12 and Settings with 100,000 hands is checked in E12-S08, so this story does not repeat them. Likely needs indexed queries (by session id) rather than full scans.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-053, REQ-055

Plan key: E13-S11 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given storage seeded with 100,000 hand records across 500 sessions, When Splash, Home, Game Config, the Table, the Hand Review panel and the Session Report are each opened, Then each opens without error [REQ-053.1]
- [ ] #2 Given the 100,000-hand seed, When 200 hints and 200 hand ends are timed at the table, Then p95 is at most 1.0 s for the hint card and at most 1.0 s for the Hand Review panel [REQ-053.1, REQ-055.1, REQ-055.2]
- [ ] #3 Given the 100,000-hand seed, When 200 bot decisions are timed and the table is profiled during advice computation, Then bot decision p95 is at most 100 ms and no frame exceeds 100 ms [REQ-053.1, REQ-055.3, REQ-055.6]
- [ ] #4 Given the 100,000-hand seed, When the user ends a session and opens its Session Report, Then the report opens with values for that session only [REQ-053.1]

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
Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. (Unblocked transitively via TASK-13.4.)

