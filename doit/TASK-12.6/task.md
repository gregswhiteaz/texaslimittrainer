File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-12.6 - Turn-off-automatic-opening-of-the-Hand-Review-panel.md

Task TASK-12.6 - Turn off automatic opening of the Hand Review panel
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 161000
Created: 2026-11-17 22:47 (UTC)
Updated: 2026-11-24 16:27 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-12 - Tune the trainer
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 40 total):
├─ TASK-9.7 - See a grade summary badge after each hand when auto-open is off [completed]
│  └─ TASK-9.1 - Review each decision of the hand I just played [completed]
│     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│     │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│     │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│     │     │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│     │     │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│     │     │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│     │     │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│     │     │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│     │     │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│     │     │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│     │     │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│     │     │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│     │     │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│     │     │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│     │     │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│     │     │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│     │     │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│     │     │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│     │     │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│     │     │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│     │     │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│     │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│     └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
└─ TASK-12.3 - Open Settings over the table without pausing the session [completed]
   ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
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

Dependents (2 direct, 2 total):
├─ TASK-12 - Tune the trainer [To Do]
└─ TASK-12.4 - Delete all my data after confirming [To Do]
   └─ TASK-12 - Tune the trainer [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to stop the Hand Review panel opening after every hand, so that I can play hands back to back and review only when I choose.

Settings toggle 'Open the hand review panel after every hand', default on. Wires the setting that E09-S07 reads: when off, the panel does not open by itself and the grade summary badge appears instead (badge behaviour is E09-S07). Saved at once and kept across launches. A change made mid-session via the overlay applies from the next hand end.

## Requirements covered
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.

Covers: REQ-050

Plan key: E12-S05 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a fresh install, When the Settings screen is shown, Then 'Open the hand review panel after every hand' is on [REQ-050.2]
- [ ] #2 Given the user turned auto-open off in Settings, When a hand in which the user made a decision other than folding preflop ends, Then the Hand Review panel does not open and the grade summary badge is shown [REQ-050.2]
- [ ] #3 Given auto-open is off, When the app is closed and relaunched, Then the toggle is still off [REQ-050.2]
- [ ] #4 Given auto-open is on and the overlay is opened during a hand, When the user turns it off, closes the overlay and the hand ends, Then the panel does not open for that hand [REQ-050.2, REQ-050.5]
- [ ] #5 Given auto-open is off and the user clicks the grade badge just as the next hand's auto-deal renders, When the next hand starts, Then no review from an earlier hand is held (a held review whose hand number differs from the table's is dropped) and the next hand is not stalled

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
AC added from TASK-9.7 follow-up (code review MINOR badge-click-races-auto-deal-render / judge J-1-02, doc-121): when the hand number changes, setReview(r => r && r.hand.handNumber !== table.handNumber ? null : r).

