File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-4.8 - Keep-bot-banter-rare-and-free-of-hidden-information.md

Task TASK-4.8 - Keep bot banter rare and free of hidden information
==================================================

Status: ○ To Do
Priority: Low
Type: feature
Ordinal: 136000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-4 - Follow the action at a glance
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 28 total):
└─ TASK-4.2 - See a bot's in-style speech bubble after a table event [completed]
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
   └─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
      └─ TASK-6.7 - Record an edited line-up as Custom [completed]
         └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
            ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
            │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
            │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
            │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
            ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
            │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
            └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
               └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-4 - Follow the action at a glance [To Do]

Description:
--------------------------------------------------
As a player, I want bot banter that never gives away hidden information, so that banter adds flavour without distracting me or misleading my reads.

Each bot speaks at most once per 10 hands. Banter never reveals hidden cards or the bot's strategy: lines contain no card names, hand names or strategy statements, and which line is chosen (and whether a bot speaks) never depends on hidden cards. Builds on E04-S07.

## Requirements covered
- REQ-071 (Could): Bot banter — Where banter is turned on in Settings, a bot shall occasionally show a short, original speech-bubble line matching its style after table events, at most once per 10 hands per bot.

Covers: REQ-071

## Notes
The hand-name ban is for the line text; a bubble after a showdown loss must not echo the shown hand either.

Plan key: E04-S08 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a 1,000-hand seeded 6-max session with banter on, When bubbles are counted per bot, Then no bot shows more than one bubble in any 10 consecutive hands [REQ-071.4]
- [ ] #2 Given a bot spoke in hand 40 and a trigger event for it occurs in hand 45, When hand 45 ends, Then that bot shows no bubble [REQ-071.4]
- [ ] #3 Given the banter line files, When the content check runs, Then no line contains a card rank with suit, a hand name (such as "pair", "flush", "straight") or a statement of what the bot holds or will do, and a violating line fails the check naming the line [REQ-071.6]
- [ ] #4 Given the same seed and table events in two runs where only the bots' hidden hole cards differ, When banter is chosen, Then the same bots speak in the same hands with the same lines [REQ-071.6]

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

