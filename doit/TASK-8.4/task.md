File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-8.4 - See-approximate-and-short-stack-labels-on-the-hint-card.md

Task TASK-8.4 - See approximate and short-stack labels on the hint card
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 147000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-8 - Ask for a hint
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 26 total):
├─ TASK-7.16 - Label advice as approximate at non-reference table sizes [completed]
│  ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│  │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │     ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │     │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │     │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │     │        └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │     └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │        └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │           └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │              ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │              └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │                 └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  └─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
│     └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
├─ TASK-7.17 - Add a short-stack note to sit-and-go advice [completed]
│  ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  ├─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│  └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed] (shown above)
└─ TASK-8.1 - Ask for a hint and see the recommended action with its numbers and reason [completed]
   ├─ TASK-3.2 - Choose only legal actions with their exact amounts [completed]
   │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   ├─ TASK-3.6 - Keep the table responsive while bots and advice compute [completed]
   │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
   ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
   │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed] (shown above)
   │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
   │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
   │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
   │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
      ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
      └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
         └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-8 - Ask for a hint [To Do]

Description:
--------------------------------------------------
As a learner, I want the hint card to tell me when its advice is approximate or affected by a short stack, so that I know how far to trust the hint at unusual table sizes and stack depths.

The advice result carries an optional approximate label (E07-S16: table sizes 3, 4, 5, 7 -> 'approximate (based on 6-max)', 8 -> 'approximate (based on full ring)') and an optional short-stack note (E07-S17: sit-and-go with the user's stack under 10 big bets of the current level), both as fields separate from the explanation. The hint card shows each when present. Sit-and-go tables arrive with E05; this story can be tested with a sit-and-go table-state fixture.

## Requirements covered
- REQ-041 (Should): Approximate and short-stack labels — Where the table size is not a reference size, every hint and review entry shall carry the label "approximate"; where the user's stack in a sit-and-go is below 10 big bets, advice shall add a one-sentence short-stack note.

Covers: REQ-041

Plan key: E08-S03 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a decision at a table of 3, 4, 5 or 7 players, When the user opens Hint, Then the card shows "approximate (based on 6-max)" [REQ-041.1]
- [ ] #2 Given a decision at a table of 8 players, When the user opens Hint, Then the card shows "approximate (based on full ring)" [REQ-041.1]
- [ ] #3 Given a decision at a table of 2, 6, 9 or 10 players, When the user opens Hint, Then the card shows no approximate label [REQ-041.1]
- [ ] #4 Given a sit-and-go decision with the user's stack at 9 big bets of the current level, When the user opens Hint, Then the card shows exactly one short-stack sentence apart from the explanation; and at 10 big bets no short-stack sentence is shown [REQ-041.2]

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

