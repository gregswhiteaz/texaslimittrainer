File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-13.3 - Stop-dealing-when-the-last-hand-could-not-be-saved.md

Task TASK-13.3 - Stop dealing when the last hand could not be saved
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 101000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-26 08:56 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-13 - Rely on a private offline app
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 32 total):
├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │  │  │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │  │  │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │  │  │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │  │  │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │  │  │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │  │  │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │  │  │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │     │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │     │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │     │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │     │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │     │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │     │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │     │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │     │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │     │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │     │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │     │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│  ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
│  │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│  │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│  │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│  │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│  │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│  │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│  │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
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
As a learner, I want to be told when the last hand could not be saved before any new hand is dealt, so that I never keep playing while my history is silently lost.

Applies to the hand-record write (E03-S09) and the session-state write after each hand (E03-S11). If either write fails (e.g. QuotaExceededError, transaction abort), no new hand is dealt and a dialog states that the last hand could not be saved, offering Retry and Leave table. Retry repeats the failed write(s); on success the next hand is dealt as usual, on failure the message stays. Leave table ends the session as Leave table does elsewhere (REQ-004.5, E10-S01). Tests use a test build whose storage adapter can be made to fail.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.

Covers: REQ-053

## Notes
Report writes on Leave table may also fail; if so, show the same message rather than a report with missing data.

Plan key: E13-S03 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a test build where the write of hand 9's record fails with a quota error, When hand 9 ends, Then hand 10 is not dealt and a message states that the last hand could not be saved, with Retry and Leave table [REQ-053.2]
- [ ] #2 Given a test build where the session-state write after hand 9 fails, When hand 9 ends, Then hand 10 is not dealt and the same message with Retry and Leave table is shown [REQ-053.2]
- [ ] #3 Given the message is shown and storage writes succeed again, When the user chooses Retry, Then hand 9's record and the session state are stored and hand 10 is dealt [REQ-053.2]
- [ ] #4 Given the message is shown and storage still fails, When the user chooses Retry, Then no hand is dealt and the message with Retry and Leave table is shown again [REQ-053.2]
- [ ] #5 Given the message is shown, When the user chooses Leave table, Then the session ends, no further hand is dealt and the Leave table flow runs [REQ-053.2]
- [ ] #6 Given the message is shown for 60 seconds with no user input, When the table is observed, Then no hand has been dealt and no bot has acted [REQ-053.2]
- [ ] #7 Given a hand whose record write failed because a decision grade failed (TASK-9.10), When the user chooses Retry, Then the grades are requested again before the hand record is written, and on success the review panel opens and dealing resumes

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
AC added from TASK-9.10 follow-up (doc-157)

