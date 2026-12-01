File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-12.9 - Warn-me-in-Settings-when-the-browser-can-clear-my-history.md

Task TASK-12.9 - Warn me in Settings when the browser can clear my history
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 165000
Created: 2026-11-17 22:47 (UTC)
Updated: 2026-11-25 18:06 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-12 - Tune the trainer
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 37 total):
└─ TASK-12.3 - Open Settings over the table without pausing the session [completed]
   ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
   │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
   │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │     │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │     │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │     │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │     │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │     │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │     │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │     │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │     │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │     │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │     │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │     │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │     │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │     │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │     │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │     │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │     │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │     │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │     │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
   ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
   │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
   │     ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
   │     │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
   │     │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
   │     │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │     │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
   │     │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
   │     │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
   │     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
   │     ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
   │     │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
   │     │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
   │     │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
   │     │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
   │     │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
   │     │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
   │     │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │     │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
   │     │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │     ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
   │     │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
   │     └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
   │        └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
   ├─ TASK-3.18 - Play at Realistic bot pace [completed]
   │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
   │  └─ TASK-3.13 - Play at Rapid bot pace [completed]
   │     └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
   ├─ TASK-4.9 - See my session's playing time and hands-per-hour pace in the header [completed]
   │  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
   │  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
   └─ TASK-12.2 - Hide opponent style labels at the table [completed]
      ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
      └─ TASK-12.1 - Open Settings from Home and see the app version [completed]
         └─ TASK-2.1 - Start a game from Home through Game Config [completed]
            └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-12 - Tune the trainer [To Do]

Description:
--------------------------------------------------
As a learner, I want to see a warning when my history is not protected by persistent storage, so that I know the browser could clear my training history and can decide how to use the app.

E13 requests persistent storage (navigator.storage.persist) on first launch and records whether it was granted. When the recorded value is 'not granted' (including when the API is unavailable), the 'Your data' section of Settings shows a one-line warning that the browser can clear history under storage pressure. When granted, no warning is shown. Tests set the recorded flag directly.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-053, REQ-057

## Notes
Uses the flag written by E13 (same wave, so no dependency edge); read it through one settings/meta accessor.

Plan key: E12-S09 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the recorded persistent-storage result is not granted, When the Settings screen is shown, Then the Your data section shows a single-line warning that the browser can clear history under storage pressure [REQ-053.3]
- [ ] #2 Given the recorded persistent-storage result is granted, When the Settings screen is shown, Then no storage warning is shown [REQ-053.3]
- [ ] #3 Given the recorded result is not granted, When Settings is opened as the overlay from the table, Then the same one-line warning is shown [REQ-053.3]
- [ ] #4 Given the Settings screen at 1280 x 720 with the warning shown, When its layout is measured, Then the warning occupies one line of text [REQ-053.3]

Definition of Done:
--------------------------------------------------
- [ ] #1 axe reports zero serious or critical violations on Settings with the storage warning shown, in Chromium and WebKit [REQ-057.1]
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
From TASK-12.2 (doc-142): settings saves currently only log failures (console.error 'Settings could not be saved'); this story should surface them.

Correction: the save-failure message from TASK-12.2 is tracked in TASK-12.11, not here.

From TASK-13.2: the persistent-storage request result is stored in the IndexedDB meta store (DB v5) as {granted} under 'persistentStorage'; read it with readPersistentStorage(): Promise<boolean|null> (null = nothing recorded yet; recommend showing the warning for null too). Reset all data (E12) must also clear the meta store.

