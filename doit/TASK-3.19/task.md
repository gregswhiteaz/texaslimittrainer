File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-3.19 - Read-every-amount-as-US-dollars-in-English.md

Task TASK-3.19 - Read every amount as US dollars in English
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 124000
Created: 2026-11-17 23:04 (UTC)
Updated: 2026-11-17 23:22 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-3 - Play hands at the table
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2, doc-3

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 14 total):
└─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
   ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-3 - Play hands at the table [To Do]

Description:
--------------------------------------------------
As a learner, I want every amount on the table shown as US dollars with thousands separators, so that I can read stacks and pots at a glance.

English text throughout the Table screen; cash amounts are US dollars with a $ sign and thousands separators (e.g. $1,240, $12,500). Sit-and-go chip amounts have no $ (E03-S06, E05).

## Requirements covered
- REQ-060 (Should): Compatibility and look — TLH Trainer shall run and install as a PWA in the latest two major versions of Chrome and Safari on macOS at window sizes of 1280 × 720 and larger, using the branded dark theme.

Covers: REQ-060

Plan key: E03-S19 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a stack of 1240 dollars and a pot of 12500 dollars, When they are shown, Then they read "$1,240" and "$12,500" [REQ-060.4]
- [ ] #2 Given a bet of 999 dollars and a stack of 1000 dollars, When they are shown, Then they read "$999" and "$1,000" [REQ-060.4]
- [ ] #3 Given the Table screen at every street and the bust dialog, When every visible label and accessible name is compared with the English copy list for that screen, Then each matches its English entry and none is missing or in another language [REQ-060.4]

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

