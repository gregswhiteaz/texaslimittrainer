File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-6.13 - Compute-every-bot-decision-within-100-ms.md

Task TASK-6.13 - Compute every bot decision within 100 ms
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 105000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-6 - Face distinct opponents
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 17 total):
└─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
   ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
   │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
   │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
   │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │           ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │           │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │           │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │           │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │           │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │           │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │           │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │           │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │           ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │           │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │           └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │              ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │              │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │              └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
   │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
      └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)

Dependents (2 direct, 3 total):
├─ TASK-6 - Face distinct opponents [To Do]
└─ TASK-13.10 - Keep every screen within its time limits with 100,000 stored hands [To Do]
   └─ TASK-13 - Rely on a private offline app [To Do]

Description:
--------------------------------------------------
As a learner, I want bots that decide within 100 ms, so that hands keep moving at Rapid speed and I can play 200 or more hands an hour.

REQ-055.3: bot decision computed in at most 100 ms at the 95th percentile on the reference machine (Apple-silicon Mac, latest Chrome). Fit: automated timing test reporting p95 over 200 samples. Postflop multiway equity is the likely bottleneck; sample all streets and table sizes up to 10.

## Requirements covered
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-055

## Notes
In the app, bot decisions run off the main thread with the advice engine (REQ-055.6, E03).

Plan key: E06-S14 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given 200 sampled decision points per style spanning preflop, flop, turn and river at table sizes 2, 6 and 10, When each bot decision is timed in latest Chrome on the reference machine, Then the 95th-percentile time for each style is at most 100 ms [REQ-055.3]
- [ ] #2 Given the timing test, When a style's 95th-percentile time exceeds 100 ms, Then the test prints the style and its p95 and fails [REQ-055.3]

Definition of Done:
--------------------------------------------------
- [ ] #1 Measured p95 per style on the reference machine is recorded in the story notes [REQ-055.3]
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

