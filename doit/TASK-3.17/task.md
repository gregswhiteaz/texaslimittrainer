File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-3.17 - Operate-every-table-control-with-native-buttons-and-large-targets.md

Task TASK-3.17 - Operate every table control with native buttons and large targets
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 125000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-29 09:54 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-3 - Play hands at the table
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (5 direct, 36 total):
├─ TASK-3.2 - Choose only legal actions with their exact amounts [completed]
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
├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│  └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
├─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
│  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│     └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│        ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│        │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│        │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│        │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│        │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│        │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│        │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│        ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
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
├─ TASK-3.14 - See an opponent's observed VPIP, PFR and aggression on hover or tap [completed]
│  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
└─ TASK-3.15 - Change speed during a session from the table [completed]
   ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
   └─ TASK-3.18 - Play at Realistic bot pace [completed]
      ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
      └─ TASK-3.13 - Play at Rapid bot pace [completed]
         └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-3 - Play hands at the table [To Do]

Description:
--------------------------------------------------
As a learner, I want every control on the Table screen to be a native, focusable control at least 44 x 44 px, so that I can play long sessions without misclicks and use the keyboard focus if I want.

Applies to all Table screen controls: action buttons, Leave table, speed control, seat stats targets, dialog buttons. Controls are native buttons, links or form fields reachable with Tab and activated with Enter or Space while focused (this is not a shortcut: REQ-022.3 still forbids single-key shortcuts when nothing is focused). Interactive targets are at least 44 x 44 CSS px. Action buttons' 44 x 44 px size is verified in E03-S02 and not re-measured here.

## Requirements covered
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-057

Plan key: E03-S17 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the Table screen during the user's turn, When the user presses Tab repeatedly, Then focus reaches every action button, Leave table, the speed control and every bot seat's stats target, and each is a native button, link or form field [REQ-057.2]
- [ ] #2 Given the Call button has keyboard focus, When the user presses Enter, Then the user calls [REQ-057.2]
- [ ] #3 Given the Fold button has keyboard focus, When the user presses Space, Then the user folds [REQ-057.2]
- [ ] #4 Given the bust dialog is open, When the user tabs to Rebuy and presses Enter, Then the rebuy happens [REQ-057.2]
- [ ] #5 Given the Table screen and the bust dialog at 1280 x 720, When Leave table, the speed control, every seat stats target and the dialog buttons are measured, Then each is at least 44 x 44 CSS px [REQ-057.4]
- [ ] #6 Given a bot seat's stats target has keyboard focus, When the user presses Enter or Space, Then the stats panel (VPIP, PFR, Aggression, over N hands) opens and Escape or moving focus away closes it [REQ-031, REQ-057.2]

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
AC (keyboard opens/closes seat stats panel) added from TASK-3.14 follow-up.

