File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-4.3 - Keep-the-action-log-collapsed-or-expanded-as-I-left-it.md

Task TASK-4.3 - Keep the action log collapsed or expanded as I left it
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 126000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-4 - Follow the action at a glance
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 15 total):
└─ TASK-4.1 - Follow every action of the hand in an action log [completed]
   └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
      ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
      │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
      │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
      │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
      │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
      │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
      │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
      │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
      │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
      │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
      │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
      │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
      │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
      │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
      │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
      │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
      │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
      │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
      │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
      └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)

Dependents (3 direct, 8 total):
├─ TASK-4 - Follow the action at a glance [To Do]
├─ TASK-12.4 - Delete all my data after confirming [To Do]
│  └─ TASK-12 - Tune the trainer [To Do]
└─ TASK-13.6 - Migrate my stored data in order when a new version changes the schema [To Do]
   ├─ TASK-13 - Rely on a private offline app [To Do]
   ├─ TASK-13.7 - Keep my old data intact when a migration fails [To Do]
   │  ├─ TASK-13 - Rely on a private offline app [To Do] (shown above)
   │  └─ TASK-13.11 - Prove every screen passes automated accessibility checks [To Do]
   │     └─ TASK-13 - Rely on a private offline app [To Do] (shown above)
   └─ TASK-13.8 - Get new versions at the next launch, never mid-session [To Do]
      ├─ TASK-13 - Rely on a private offline app [To Do] (shown above)
      └─ TASK-13.11 - Prove every screen passes automated accessibility checks [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want the action log to stay collapsed or expanded as I last set it, so that I choose once how much of the table the log takes up.

The action log (E04-S01) has a collapse/expand control on the Table screen. The chosen state is stored locally and kept across hands, sessions and app launches. The control is a native button reachable with Tab and at least 44 x 44 CSS px (table control rules, E03-S17).

## Requirements covered
- REQ-023 (Should): Action log — The Table screen shall show an action log listing every action of the current hand in order, which the user can collapse and expand.
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-023, REQ-057

## Notes
E13 owns schema versioning of local stores (REQ-054); store this UI preference where E13 can version it. Reset all data (E12) clears it.

Plan key: E04-S02 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the action log is expanded, When the user collapses it, Then the entries are hidden and the control offers Expand; When the user expands it, Then the entries of the current hand are shown again in order [REQ-023.4]
- [ ] #2 Given the user collapsed the log during hand 20, When hand 21 is dealt, Then the log is still collapsed [REQ-023.4]
- [ ] #3 Given the user collapsed the log, When the session ends and a new session starts, Then the log is collapsed [REQ-023.4]
- [ ] #4 Given the user expanded the log, When the app is closed and relaunched and a table is opened, Then the log is expanded [REQ-023.4]
- [ ] #5 Given the Table screen at 1280 x 720, When the user tabs to the log's collapse control and presses Enter or Space, Then the log toggles; and the control is a native button at least 44 x 44 CSS px [REQ-057.2, REQ-057.4]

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

