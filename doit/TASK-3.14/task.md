File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-3.14 - See-an-opponents-observed-VPIP-PFR-and-aggression-on-hover-or-tap.md

Task TASK-3.14 - See an opponent's observed VPIP, PFR and aggression on hover or tap
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 102000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-22 17:47 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-3 - Play hands at the table
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 29 total):
├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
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
└─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-3 - Play hands at the table [To Do]
└─ TASK-3.17 - Operate every table control with native buttons and large targets [To Do]
   └─ TASK-3 - Play hands at the table [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to see a bot's observed style stats by hovering over or tapping its seat, so that I learn to read opponents from their numbers.

Stats panel per bot seat with VPIP %, PFR % and aggression % observed in the current session and "over N hands", computed with the shared style-stat functions (E07-S08) from this session's hand records (aggression is postflop-only, REQ-045.3). Below 10 observed hands each value shows "—" with the hand count. A replacement bot (E06-S08) starts from zero: stats are keyed by bot id, not seat. The panel closes when the pointer leaves the seat or the user taps elsewhere.

## Requirements covered
- REQ-031 (Should): Opponent stats on hover or tap — When the user hovers over or taps a bot's seat, the Table screen shall show that bot's VPIP, PFR and aggression as observed this session and the number of hands they are based on.

Covers: REQ-031

Plan key: E03-S15 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a scripted 20-hand session, When the user hovers over a bot's seat, Then the panel shows VPIP %, PFR % and aggression % equal to the values recomputed from the session's hand records and "over 20 hands" [REQ-031.1]
- [ ] #2 Given a bot observed for 9 hands, When the user taps its seat, Then each value shows "—" and the panel shows "over 9 hands" [REQ-031.2]
- [ ] #3 Given a bot observed for exactly 10 hands, When the user hovers over its seat, Then each value is shown as a percentage [REQ-031.2]
- [ ] #4 Given seat 3's bot busted after 25 hands and was replaced, When the user hovers over seat 3 in the next hand, Then the seat shows the new bot's name and $160 and the panel shows "—" values "over 0 hands" [REQ-031.3]
- [ ] #5 Given the stats panel is open from hovering, When the pointer leaves the seat, Then the panel closes [REQ-031.4]
- [ ] #6 Given the stats panel is open from tapping, When the user taps elsewhere on the screen, Then the panel closes [REQ-031.4]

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
From TASK-6.8 (D-7): bot identity is the never-reused display name (Ava…Ivy, then Jay…Zed, 'Jay 2'…); SessionSeat has no id field — add one only if this story needs more than the name.

