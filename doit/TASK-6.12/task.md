File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-6.12 - Prove-TAG-beats-tables-of-each-weaker-style.md

Task TASK-6.12 - Prove TAG beats tables of each weaker style
==================================================

Status: ◒ In Progress
Priority: High
Type: feature
Ordinal: 100000
Assignee: @claude
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-29 04:21 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-6 - Face distinct opponents
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 23 total):
├─ TASK-6.10 - Report each bot's BB/100 with a 95% confidence interval [completed]
│  └─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│     └─ TASK-6.7 - Record an edited line-up as Custom [completed]
│        └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│           ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│           │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│           │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│           │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│           │           ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│           │           │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│           │           │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│           │           │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│           │           │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│           │           │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│           │           │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│           │           │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│           │           ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│           │           │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│           │           └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│           │              ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│           │              │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│           │              └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│           ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│           │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│           └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│              └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
└─ TASK-6.17 - Keep Calling station and Maniac bots inside their style bands [completed]
   └─ TASK-7.8 - Recommend betting or raising for value [completed]
      └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
         └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-6 - Face distinct opponents [To Do]
└─ TASK-6.32 - Make TAG beat a table of five Maniacs [To Do]

Description:
--------------------------------------------------
As a learner, I want TAG bots proven to win against tables of any single weaker style, so that beating the bots means something because the TAG strategy behind them is sound.

Three 100,000-hand 6-max harness runs, one TAG against five bots of one weaker style each. These are not presets, so the playtest `--lineup` option also accepts an explicit comma-separated style per seat using the tokens tag, calling-station, maniac and rock (glossary: TAG, Calling station, Maniac, Rock); an unknown token or a seat count that does not match `--size` is rejected. Pass = TAG's lower 95% confidence bound (E06-S10) above 0 BB/100. If a run fails, tune TAG or the advice rules, keeping E06-S16/S17 bands and the golden spots green.

## Requirements covered
- REQ-030 (Should): TAG bot strength — In headless playtests of 100,000 hands, a TAG bot seated with five bots of any single weaker style shall win at a positive rate.
- REQ-062 (Must): Headless playtest CLI — The project shall provide a command-line playtest runner that plays seeded bot-only hands with the production engine, checks invariants after every action and reports results.

Covers: REQ-030, REQ-062

Plan key: E06-S12 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,calling-station,calling-station,calling-station,calling-station,calling-station`, When it completes, Then TAG's BB/100 lower 95% bound is above 0 [REQ-030.1]
- [ ] #2 Given the same run with five Rocks (`--lineup tag,rock,rock,rock,rock,rock`), When it completes, Then TAG's BB/100 lower 95% bound is above 0 [REQ-030.3]
- [ ] #3 Given `--lineup` with a per-seat list containing a token other than tag, calling-station, maniac or rock, or with a seat count different from `--size`, When the playtest starts, Then it prints the accepted tokens and the expected seat count and exits non-zero without playing [REQ-062.1]
- [ ] #4 Given a TAG-strength run large enough to need the million tool's shards, When the combined report is printed, Then each style's BB/100 and 95% CI are pooled across shards (not only printed per shard)

Definition of Done:
--------------------------------------------------
- [ ] #1 The three strength runs are part of the nightly / on-demand CI job and their results are recorded in the story notes [REQ-030.1, REQ-030.2, REQ-030.3]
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
AC added from TASK-6.10 follow-up (cross-shard pooling of win rates)

From TASK-6.25 (doc-130): after bots switched to action ranges and Mixed tables keep their styles, the Maniac wins about +12 BB/100 at the fixed Mixed table because bots fold to it by design. Measure TAG vs Maniac tables with current bots before pinning thresholds. Also: TAG PFR sits only 0.6 above its band floor in Mixed 100k runs.

AC#2 (five Maniacs, REQ-030.2) moved to TASK-6.32 per autopilot Q-3 (recommended B): seed-42 100k run measured TAG -3.85 BB/100 (lower bound -5.08); passing needs shared advice-rule tuning. This task keeps per-seat --lineup, shard pooling, strength workflow and recorded results (Maniac run recorded as FAIL).

