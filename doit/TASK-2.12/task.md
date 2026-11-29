File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-2.12 - See-a-branded-splash-while-the-app-loads.md

Task TASK-2.12 - See a branded splash while the app loads
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 113000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-18 20:51 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-2 - Launch and set up a session
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 14 total):
└─ TASK-2.1 - Start a game from Home through Game Config [completed]
   └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
      ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
      │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
      │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
      │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
      │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
      │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
      │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
      ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
      │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
      └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
         ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
         │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
         ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
         │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
         └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
            ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
            │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
            └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)

Dependents (5 direct, 9 total):
├─ TASK-2 - Launch and set up a session [To Do]
├─ TASK-13.6 - Migrate my stored data in order when a new version changes the schema [To Do]
│  ├─ TASK-13 - Rely on a private offline app [To Do]
│  ├─ TASK-13.7 - Keep my old data intact when a migration fails [To Do]
│  │  ├─ TASK-13 - Rely on a private offline app [To Do] (shown above)
│  │  └─ TASK-13.11 - Prove every screen passes automated accessibility checks [To Do]
│  │     └─ TASK-13 - Rely on a private offline app [To Do] (shown above)
│  └─ TASK-13.8 - Get new versions at the next launch, never mid-session [To Do]
│     ├─ TASK-13 - Rely on a private offline app [To Do] (shown above)
│     └─ TASK-13.11 - Prove every screen passes automated accessibility checks [To Do] (shown above)
├─ TASK-13.9 - Reach Home within 3 seconds on a repeat launch [To Do]
│  ├─ TASK-13 - Rely on a private offline app [To Do] (shown above)
│  └─ TASK-13.10 - Keep every screen within its time limits with 100,000 stored hands [To Do]
│     └─ TASK-13 - Rely on a private offline app [To Do] (shown above)
├─ TASK-13.11 - Prove every screen passes automated accessibility checks [To Do] (shown above)
└─ TASK-13.12 - Install TLH Trainer to the Dock from Chrome or Safari [To Do]
   └─ TASK-13 - Rely on a private offline app [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to see a branded splash screen while the app loads, so that I know the app is starting and reach Home without extra clicks.

On launch the splash shows the TLH logo (brand/tlh-logo.jpg) and a loading indicator until the rules engine and strategy data (charts, ranges) have loaded, then opens Home with no click or key press. If loading fails, the splash shows an error message and a Retry button that restarts loading. Test with a test build in which the strategy data is unloadable. Launch-time limit (REQ-055.4) and migration errors (REQ-054.3) are E13.

## Requirements covered
- REQ-001 (Should): Splash screen on launch — When the app launches, TLH Trainer shall show the splash screen with the TLH logo until the rules engine and strategy data have loaded, then open the Home screen without user input.
- REQ-060 (Should): Compatibility and look — TLH Trainer shall run and install as a PWA in the latest two major versions of Chrome and Safari on macOS at window sizes of 1280 × 720 and larger, using the branded dark theme.
- REQ-061 (Should): Legal and content — TLH Trainer shall use play money only and shall contain only strategy text and data written for this project.

Covers: REQ-001, REQ-060, REQ-061

Plan key: E02-S12 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the app is launched, When the rules engine and strategy data are loading, Then the splash shows the TLH logo image and a loading indicator [REQ-001.1, REQ-061.3, REQ-060.3]
- [ ] #2 Given the splash, When loading completes, Then the Home screen opens with no click or key press [REQ-001.2]
- [ ] #3 Given a test build with unloadable strategy data, When the app is launched, Then the splash shows an error message and a Retry button and Home does not open [REQ-001.3]
- [ ] #4 Given the load error is shown and the strategy data has become loadable, When the user chooses Retry, Then loading restarts and Home opens without further input [REQ-001.3]
- [ ] #5 Given the load error is shown and the strategy data is still unloadable, When the user chooses Retry, Then loading restarts and the error message and Retry are shown again [REQ-001.3]
- [ ] #6 Given the splash and Home screens, When they show the logo, Then they reuse src/assets/tlh-logo.jpg and add no other copy of the logo image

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
AC added from TASK-3.5 follow-up (doc-20).

