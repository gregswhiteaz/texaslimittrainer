File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-7.17 - Add-a-short-stack-note-to-sit-and-go-advice.md

Task TASK-7.17 - Add a short-stack note to sit-and-go advice
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 142000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-18 19:10 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-7 - Get trustworthy advice
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 10 total):
├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
├─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
└─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
   └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)

Dependents (4 direct, 10 total):
├─ TASK-5.4 - Raise the sit-and-go limits every 10 hands on the published schedule [To Do]
│  ├─ TASK-5 - Play a sit-and-go [To Do]
│  ├─ TASK-5.5 - See the current level, its limits and hands to the next level in the header [To Do]
│  │  ├─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  │  └─ TASK-5.6 - See the level on Home's Resume entry for a paused sit-and-go [To Do]
│  │     └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  └─ TASK-5.10 - Prove the sit-and-go structure over the 1,000,000-hand invariant run [To Do]
│     └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
├─ TASK-7 - Get trustworthy advice [To Do]
├─ TASK-8.4 - See approximate and short-stack labels on the hint card [To Do]
│  └─ TASK-8 - Ask for a hint [To Do]
└─ TASK-9.9 - See approximate and short-stack labels in review entries [To Do]
   └─ TASK-9 - Review the hand just played [To Do]

Description:
--------------------------------------------------
As a learner, I want a one-sentence short-stack note when my tournament stack is under 10 big bets, so that I remember that a short stack changes how many bets I can still make.

In a sit-and-go, when the user's stack is under 10 big bets of the current level, every hint and review entry adds one short-stack sentence (a field separate from the three-sentence explanation). Tournament-specific strategy (ICM, bubble play) is not applied: the recommendation itself is the cash-style one.

## Requirements covered
- REQ-041 (Should): Approximate and short-stack labels — Where the table size is not a reference size, every hint and review entry shall carry the label "approximate"; where the user's stack in a sit-and-go is below 10 big bets, advice shall add a one-sentence short-stack note.

Covers: REQ-041

## Notes
PlayerView must expose game type and the current level's big bet; E05 provides the SNG level schedule.

Plan key: E07-S17 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a sit-and-go decision with the user's stack at 9 big bets of the current level, When advice is requested, Then the result includes exactly one short-stack sentence [REQ-041.2]
- [ ] #2 Given a sit-and-go decision with the user's stack at 10 big bets of the current level, When advice is requested, Then no short-stack note is included [REQ-041.2]
- [ ] #3 Given a cash-game decision with the user's stack at 5 big bets, When advice is requested, Then no short-stack note is included [REQ-041.2]
- [ ] #4 Given identical sit-and-go and cash-game PlayerViews apart from game type, When advice is requested, Then the recommended action and numbers are identical [REQ-041.3]
- [ ] #5 Given a sit-and-go preflop decision with the user's stack at 9 big bets of the current level, When advice is requested, Then the chart recommendation includes exactly one short-stack sentence [REQ-041.2]
- [ ] #6 Given a sit-and-go decision at 9 big bets of the current level that the user answered, When the grade result for the review entry is produced, Then it carries the same short-stack sentence as the recommendation [REQ-041.2]
- [ ] #7 Given a preflop decision where the hero cannot afford a full call or raise, When recommendPreflop is asked, Then it returns a legal all-in action and does not throw
- [ ] #8 Given a postflop decision with a short all-in call or side pots, When recommendPostflop computes pot odds, Then the call amount and pot reflect only what the hero can win and must pay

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
AC added from TASK-7.2 follow-up (doc-14); depends on short all-ins from TASK-1.9.

AC added from TASK-7.3 follow-up (doc-17).

