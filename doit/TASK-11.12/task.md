File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-11.12 - Open-Statistics-within-2-seconds-with-100000-stored-hands.md

Task TASK-11.12 - Open Statistics within 2 seconds with 100,000 stored hands
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 159000
Created: 2026-11-17 22:47 (UTC)
Updated: 2026-11-30 20:20 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-11 - Track progress over time
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (5 direct, 56 total):
├─ TASK-11.2 - See my BB/100 trend from cash hands against a break-even line [completed]
│  ├─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
│  │  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  │  │  ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │  │  │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │  │  │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │  │  │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │  │  │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │  │  │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │  │  │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │  │  │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  │  │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │  │  │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │  │  │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │  │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │  │  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │  │  │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │  │  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │  │  │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │  │  │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │  │  │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  │  │  └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│  │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│  │  │  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│  │  │  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  │  │  │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│  │  │  │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  │  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│  │  │  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│  │  │  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  │  │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │  │  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│  │  │  ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
│  │  │  │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│  │  │  │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│  │  │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│  │  │  │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│  │  │  │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│  │  │  │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│  │  │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│  │  │  │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│  │  │  │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│  │  │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│  │  │  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│  │  │  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│  │  │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
│  │  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│  │  │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  │  └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
│  │     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│  │     └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
│  └─ TASK-11.1 - See my Major errors per 100 hands trend on the Statistics screen [completed]
│     ├─ TASK-2.1 - Start a game from Home through Game Config [completed]
│     │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│     ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed]
│     │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│     │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
│     │  │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
│     │  │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│     │  │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
│     │  │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
│     │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │  │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
│     │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │  └─ TASK-7.15 - Prove advice is identical for identical decisions [completed]
│     │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│     │     ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│     │     │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│     │     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
│     │     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
│     │        ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
│     │        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│     ├─ TASK-10.2 - Leave the table in the middle of a hand [completed]
│     │  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
│     └─ TASK-10.4 - See my hands played and error rates per 100 hands in the report [completed]
│        ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed] (shown above)
│        └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
├─ TASK-11.5 - Group my trends per session or per day [completed]
│  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│  ├─ TASK-11.1 - See my Major errors per 100 hands trend on the Statistics screen [completed] (shown above)
│  └─ TASK-11.4 - Filter my trends by table size and game type [completed]
│     └─ TASK-11.1 - See my Major errors per 100 hands trend on the Statistics screen [completed] (shown above)
├─ TASK-11.9 - See my average sit-and-go finishing position per trend group [completed]
│  ├─ TASK-11.4 - Filter my trends by table size and game type [completed] (shown above)
│  └─ TASK-11.5 - Group my trends per session or per day [completed] (shown above)
├─ TASK-11.10 - See my style stats separately for each table size I played [completed]
│  └─ TASK-11.8 - See my style stats over my last 1,000 hands against healthy ranges [completed]
│     ├─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│     ├─ TASK-10.3 - See my five style stats against healthy ranges for my table size [completed]
│     │  ├─ TASK-6.17 - Keep Calling station and Maniac bots inside their style bands [completed]
│     │  │  └─ TASK-7.8 - Recommend betting or raising for value [completed] (shown above)
│     │  ├─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│     │  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
│     └─ TASK-11.7 - Filter my trends by line-up [completed]
│        ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│        ├─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│        └─ TASK-11.4 - Filter my trends by table size and game type [completed] (shown above)
└─ TASK-11.11 - See whether I met the G-2 goal after 5,000 hands [completed]
   └─ TASK-11.3 - See the G-2 target line on my Major-error trend [completed]
      └─ TASK-11.1 - See my Major errors per 100 hands trend on the Statistics screen [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-11 - Track progress over time [To Do]

Description:
--------------------------------------------------
As a learner, I want the Statistics screen to render quickly even after a very large number of hands, so that checking progress never feels slow, however long I have practised.

REQ-055.5: Statistics rendered <= 2 s (p95) with 100,000 stored hands on the reference machine (Apple-silicon Mac, latest Chrome). Covers every chart, the style section, totals and the G-2 verdict. Likely needs per-hand summary rows or indexed reads rather than scanning full hand records. This story is the single home of the Statistics <= 2 s measurement; E13-S11 covers the other screens.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-053, REQ-055

## Notes
Any summary data added must be written with the hand record (records are immutable) and covered by E13's schema versioning.

Plan key: E11-S12 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given 100,000 seeded stored hands over 400 sessions, When the Statistics screen is opened 200 times, Then the p95 time from choosing Statistics to all charts, the style section and totals being rendered is 2.0 s or less [REQ-055.5, REQ-053.1]
- [ ] #2 Given 100,000 seeded stored hands, When the plotted values are compared with values recomputed from the full hand records, Then they are equal for every grouping and filter [REQ-055.5]
- [ ] #3 Given 100,000 stored hands, When Statistics opens, Then the trend read does not load and validate every full hand record in one pass (cursor or stored per-hand summaries) and meets the 2 s target
- [ ] #4 Given ~100,000 sessions or days under Session/Day grouping, When Statistics draws the charts, Then the scale is computed without spreading all points into Math.max/min (no RangeError, screen not blank)

Definition of Done:
--------------------------------------------------
- [ ] #1 Automated timing test reports the p95 over 200 samples with 100,000 hands and runs in CI as a non-flaky benchmark job [REQ-055.5]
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
AC added from TASK-11.1 follow-up (doc-134): trendData() currently reads and validates every record with getAll — fine at 3,000, likely too slow at 100,000.

AC added from TASK-11.5 follow-up (doc-138): StatisticsScreen.tsx lines ~64 and ~105-106 spread points into Math.max/min.

From TASK-11.8 review: trendHand now computes per-hand style counts on every load, and filteredStatisticsView sorts filtered hands a second time for the style window (trends.ts:548). Share one ordered array between statisticsView and styleSummary if the 2 s target needs it.

From TASK-11.10: All (the default Statistics view) now builds one style block per table size (three filter passes plus per-size sorts) on open. Include in the 2 s / 100k measurement.

