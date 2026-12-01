File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-4.6 - Watch-deals-and-chip-moves-animate-without-slowing-my-play.md

Task TASK-4.6 - Watch deals and chip moves animate without slowing my play
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 133000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-4 - Follow the action at a glance
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 24 total):
├─ TASK-3.13 - Play at Rapid bot pace [completed]
│  └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│        ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│        │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│        │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│        │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│        │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│        │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│        │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│        │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│        │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│        │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│        │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│        │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│        │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│        │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│        │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│        │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│        │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│        │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│        │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│        └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
├─ TASK-3.18 - Play at Realistic bot pace [completed]
│  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  └─ TASK-3.13 - Play at Rapid bot pace [completed] (shown above)
└─ TASK-4.5 - See each player's bet as chips in front of their seat [completed]
   ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
   ├─ TASK-3.8 - See each side pot and who wins it [completed]
   │  ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
   │  │  └─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
   │  └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
   └─ TASK-4.4 - Play on a table, rail, chips and dealer button drawn in code [completed]
      └─ TASK-3.16 - Play on a branded table that fits a 1280 x 720 window [completed]
         ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
         └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-4 - Follow the action at a glance [To Do]

Description:
--------------------------------------------------
As a player, I want to see table changes animate within my speed setting's time limit, so that the table feels alive while I still play 200+ hands an hour.

Animated events: dealing cards (hole cards and board), bet chips to the pot at street end, pot to the winner at hand end (state changes from E04-S04). Each animation lasts at most 250 ms at Rapid and at most 600 ms at Realistic (speed from the session, E03-S13/E03-S14). With the operating system's reduce-motion setting on, changes appear without animation. Animations never delay the action bar becoming enabled by more than the animation's own duration. Protects G-5.

## Requirements covered
- REQ-011 (Should): Speed choice — The Game Config screen shall let the user choose Rapid or Realistic speed, defaulting to the speed set in Settings.
- REQ-069 (Should): Speed-aware animation — TLH Trainer shall animate dealing, chips to the pot and the pot to the winner for at most 250 ms per animation at Rapid speed and at most 600 ms at Realistic speed, and shall show no motion when the operating system's reduce-motion setting is on.

Covers: REQ-011, REQ-069

## Notes
Use the Web Animations API or CSS transitions with durations taken from a single speed-to-duration map; read prefers-reduced-motion with matchMedia and react to changes.

Plan key: E04-S05 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given reduce-motion is off, When cards are dealt, bet chips move to the pot at the end of a street and the pot moves to the winner, Then each of the three events runs an animation [REQ-069.1]
- [ ] #2 Given Rapid speed, When each animation of dealing, chips to the pot and pot to the winner is timed in Chromium and WebKit, Then each lasts at most 250 ms [REQ-069.2]
- [ ] #3 Given Realistic speed, When each animation of dealing, chips to the pot and pot to the winner is timed in Chromium and WebKit, Then each lasts at most 600 ms [REQ-069.2]
- [ ] #4 Given the speed is changed from Rapid to Realistic during a session, When the next deal is animated, Then it uses the Realistic limit of at most 600 ms [REQ-069.2]
- [ ] #5 Given the browser emulates prefers-reduced-motion: reduce, When a hand is dealt, a street ends and the hand ends, Then no CSS transition or animation runs and each change is shown in its final state in the next frame [REQ-069.3]
- [ ] #6 Given Rapid speed and the user is first to act on the flop, When the flop is dealt, Then the action bar is enabled no more than 250 ms after the flop deal starts; and at Realistic no more than 600 ms after [REQ-069.4]
- [ ] #7 Given an animation is running when the user's turn begins, When the bar becomes enabled, Then the delay caused by the animation is at most that animation's measured duration [REQ-069.4]

Definition of Done:
--------------------------------------------------
- [ ] #1 With animations on at Rapid, E03-S13's bot-pacing check still passes: each bot action is displayed within 300 ms of the previous action [REQ-011.1]
- [ ] #2 With animations on at Rapid, the Hand Review panel not opening and the user folding every hand, 200 hands complete in under 60 minutes (REQ-024 fit criterion)
- [ ] #3 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #4 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [ ] #5 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [ ] #6 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [ ] #7 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [ ] #8 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [ ] #9 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [ ] #10 No new network requests beyond the app's own files [REQ-058.1]
- [ ] #11 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [ ] #12 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [ ] #13 Story documentation is written and published to Backlog.md
- [ ] #14 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled

