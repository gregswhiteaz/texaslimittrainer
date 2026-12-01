File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-12.8 - Turn-bot-banter-off.md

Task TASK-12.8 - Turn bot banter off
==================================================

Status: ○ To Do
Priority: Low
Type: feature
Ordinal: 163000
Created: 2026-11-17 22:47 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-12 - Tune the trainer
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 30 total):
├─ TASK-4.2 - See a bot's in-style speech bubble after a table event [completed]
│  ├─ TASK-3.13 - Play at Rapid bot pace [completed]
│  │  └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  │        ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │        │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │        │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │        │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │        │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │        │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │        │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │        │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │        │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │        │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │        │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │        │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │        │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │        │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │        │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │        │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │        │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │        │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │        │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  │        └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│  ├─ TASK-3.18 - Play at Realistic bot pace [completed]
│  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│  │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │  │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  └─ TASK-3.13 - Play at Rapid bot pace [completed] (shown above)
│  └─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│     └─ TASK-6.7 - Record an edited line-up as Custom [completed]
│        └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│           ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│           │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│           │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│           │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│           ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│           │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│           └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│              └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
└─ TASK-12.1 - Open Settings from Home and see the app version [completed]
   └─ TASK-2.1 - Start a game from Home through Game Config [completed]
      └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-12 - Tune the trainer [To Do]
└─ TASK-12.4 - Delete all my data after confirming [To Do]
   └─ TASK-12 - Tune the trainer [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to turn bot banter off, so that I can play without speech bubbles when I want to concentrate.

Settings toggle 'Bot banter', default on. When off, no bot shows a speech bubble (banter from E04-S07/S08). Saved at once, kept across launches; a mid-session change applies from the next table event. Banter choice uses its own seeded generator, so turning banter off never changes bot decisions.

## Requirements covered
- REQ-071 (Could): Bot banter — Where banter is turned on in Settings, a bot shall occasionally show a short, original speech-bubble line matching its style after table events, at most once per 10 hands per bot.

Covers: REQ-071

Plan key: E12-S07 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a fresh install, When the Settings screen is shown, Then it has a 'Bot banter' toggle that is on [REQ-071.5]
- [ ] #2 Given 'Bot banter' is off, When a 1,000-hand seeded 6-max Mixed session is played, Then zero speech bubbles are shown [REQ-071.5]
- [ ] #3 Given the same seed played once with banter on and once with banter off, When the two hand histories are compared, Then every bot action is identical [REQ-071.5]
- [ ] #4 Given 'Bot banter' was turned off, When the app is closed and relaunched, Then the toggle is still off [REQ-071.5]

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

