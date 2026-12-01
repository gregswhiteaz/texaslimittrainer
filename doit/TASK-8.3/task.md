File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-8.3 - Get-the-hint-card-within-one-second.md

Task TASK-8.3 - Get the hint card within one second
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 106000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-8 - Ask for a hint
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 23 total):
└─ TASK-8.1 - Ask for a hint and see the recommended action with its numbers and reason [completed]
   ├─ TASK-3.2 - Choose only legal actions with their exact amounts [completed]
   │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │     │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │     │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │     │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │     │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │     │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │     │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   ├─ TASK-3.6 - Keep the table responsive while bots and advice compute [completed]
   │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
   ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
   │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
   │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
   │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
   │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
   │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
      ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
      └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
         └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)

Dependents (2 direct, 3 total):
├─ TASK-8 - Ask for a hint [To Do]
└─ TASK-13.10 - Keep every screen within its time limits with 100,000 stored hands [To Do]
   └─ TASK-13 - Rely on a private offline app [To Do]

Description:
--------------------------------------------------
As a learner, I want the hint card to appear within a second of asking, so that hints never slow my practice down.

REQ-055.1: on the reference machine (Apple-silicon Mac, latest Chrome) the hint card is shown <= 1.0 s (p95) after clicking Hint, measured by an automated timing test over 200 samples. Computation stays in the advice worker (E03-S12) so the table never freezes (REQ-055.6).

## Requirements covered
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-055

## Notes
Precompute or cache advice for the current decision point if needed; output must stay identical (REQ-036.1).

Plan key: E08-S04 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the reference machine and 200 scripted Hint clicks over preflop, flop, turn and river decisions at 2, 6 and 10 players, When the timing test runs, Then it reports the p95 time from click to visible card and that p95 is at most 1.0 s [REQ-055.1]
- [ ] #2 Given a hint is being computed for a multiway river decision, When a long-task observer runs in Chromium, Then no main-thread task longer than 100 ms is recorded [REQ-055.6]

Definition of Done:
--------------------------------------------------
- [ ] #1 The hint timing test reports p95 over 200 samples in its output [REQ-055.1]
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

