File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-7.16 - Label-advice-as-approximate-at-non-reference-table-sizes.md

Task TASK-7.16 - Label advice as approximate at non-reference table sizes
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 141000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-7 - Get trustworthy advice
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 11 total):
├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│     ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│     │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│     │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│     │        └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│     └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│        └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│           └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│              ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│              └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│                 └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
└─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
   └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)

Dependents (3 direct, 5 total):
├─ TASK-7 - Get trustworthy advice [To Do]
├─ TASK-8.4 - See approximate and short-stack labels on the hint card [To Do]
│  └─ TASK-8 - Ask for a hint [To Do]
└─ TASK-9.9 - See approximate and short-stack labels in review entries [To Do]
   └─ TASK-9 - Review the hand just played [To Do]

Description:
--------------------------------------------------
As a learner, I want advice at 3, 4, 5, 7 or 8 players to say it is approximate, so that I know how far to trust advice at those table sizes.

Every recommendation and grade at table sizes 3, 4, 5, 7 and 8 carries the label 'approximate (based on <reference size>)' using the mapping 3-7 -> 6-max and 8 -> full ring. Hint (E08) and Hand Review (E09) display the label.

## Requirements covered
- REQ-041 (Should): Approximate and short-stack labels — Where the table size is not a reference size, every hint and review entry shall carry the label "approximate"; where the user's stack in a sit-and-go is below 10 big bets, advice shall add a one-sentence short-stack note.

Covers: REQ-041

Plan key: E07-S16 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a decision at table size 3, 4, 5 or 7, When advice is requested, Then the result carries the label 'approximate (based on 6-max)' [REQ-041.1]
- [ ] #2 Given a decision at table size 8, When advice is requested, Then the result carries the label 'approximate (based on full ring)' [REQ-041.1]
- [ ] #3 Given a decision at table size 2, 6, 9 or 10, When advice is requested, Then the result carries no approximate label [REQ-041.1]
- [ ] #4 Given a graded decision at table size 5, When the grade result for the review entry is produced, Then it carries the same approximate label as the recommendation [REQ-041.1]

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

