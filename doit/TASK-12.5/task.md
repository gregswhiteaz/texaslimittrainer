File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-12.5 - Choose-the-default-speed-for-new-sessions-in-Settings.md

Task TASK-12.5 - Choose the default speed for new sessions in Settings
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 160000
Created: 2026-11-17 22:47 (UTC)
Updated: 2026-11-25 16:54 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-12 - Tune the trainer
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 22 total):
├─ TASK-2.11 - Choose Rapid or Realistic speed for the session [completed]
│  ├─ TASK-2.1 - Start a game from Home through Game Config [completed]
│  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │     │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │     │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │     │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │     │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │     │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │     │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  ├─ TASK-3.13 - Play at Rapid bot pace [completed]
│  │  └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  │        ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│  │        └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│  └─ TASK-3.18 - Play at Realistic bot pace [completed]
│     ├─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│     │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
│     │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│     │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│     └─ TASK-3.13 - Play at Rapid bot pace [completed] (shown above)
└─ TASK-12.1 - Open Settings from Home and see the app version [completed]
   └─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-12 - Tune the trainer [To Do]
└─ TASK-12.4 - Delete all my data after confirming [To Do]
   └─ TASK-12 - Tune the trainer [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to set Rapid or Realistic as my default speed, so that every new game starts at the pace I prefer without changing it each time.

Settings 'Default speed': Rapid or Realistic, default Rapid. Writes the same settings-store value that E02-S11 reads to pre-fill Game Config's speed (REQ-012.3: speed always comes from this setting, never from the last session). The default speed does not change the speed of a session already running (that is the table's speed control, E03-S14); it applies from the next Game Config shown.

## Requirements covered
- REQ-012 (Could): Remember last configuration — When the Game Config screen opens, TLH Trainer shall pre-fill every field with the values used for the most recently started session.
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.

Covers: REQ-012, REQ-050

Plan key: E12-S04 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a fresh install, When the Settings screen is shown, Then Default speed offers exactly Rapid and Realistic with Rapid selected [REQ-050.1]
- [ ] #2 Given the last session was started at Rapid and Default speed is Realistic in Settings, When Game Config opens, Then Realistic is pre-selected [REQ-050.1, REQ-012.3]
- [ ] #3 Given Default speed is Realistic, When the app is closed and relaunched, Then Settings shows Realistic and Game Config pre-selects Realistic [REQ-050.1]
- [ ] #4 Given a session running at Rapid, When the user sets Default speed to Realistic in the Settings overlay and closes it, Then the running session stays at Rapid and the next Game Config pre-selects Realistic [REQ-050.1, REQ-050.5]
- [ ] #5 Given the last session was started at Realistic and Default speed is Rapid in Settings, When Game Config opens, Then Rapid is pre-selected [REQ-050.1, REQ-012.3]
- [ ] #6 Given the settings store created by TASK-12.1, When the default speed is chosen in Settings, Then it is written through a validated write API next to readSettings() and read back on the next launch
- [ ] #7 Given the Settings screen controls, When a control's change event fires, Then a component-level test (event-capable renderer) shows the handler is called with the merged record, and not at all while settings are loading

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
AC added from TASK-12.1 follow-up (doc-141): store exists with defaults but nothing writes or reads it yet.

AC added from TASK-12.2 follow-up (doc-142).

