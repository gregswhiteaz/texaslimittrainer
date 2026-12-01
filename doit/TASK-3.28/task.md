File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-3.28 - Read-the-showdown-result-on-the-felt-without-cramped-wrapping.md

Task TASK-3.28 - Read the showdown result on the felt without cramped wrapping
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 281000
Created: 2026-11-29 12:23 (UTC)
Labels: dream-limit-holdem-trainer, follow-up
Milestone: m-2
Parent: TASK-3 - Play hands at the table
References: doc-219

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 15 total):
└─ TASK-3.16 - Play on a branded table that fits a 1280 x 720 window [completed]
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
   └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)

Description:
--------------------------------------------------
TASK-3.16 moved the hand result onto the felt, in a band at most 412 px wide. The judge (J-1-01) found that in a showdown with a winner plus a shown hand, the band squeezes its columns in Chromium and WebKit. "Pair of kings" breaks one word per line, "You win $188" wraps onto 2-3 lines, and one WebKit result was 135 px tall. It still fits and clears the seats, but it reads poorly. One fix is to stack the Winners and Shown hands lists vertically inside the band. Holdout screenshots: ~/.claude/doit-holdout/limitholdem/TASK-3.16/e2e-result-*.png.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a showdown result with one winner and at least one shown hand at 1280x720 in Chromium and WebKit, When it is shown on the felt, Then each hand name (e.g. "Pair of kings") and each win line (e.g. "You win $188") is on a single line
- [ ] #2 Given a side-pot showdown result with Pot winners, Winners and Shown hands at 1280x720, When it is shown with Deal next hand, Then the result still stays on the felt clear of every seat and the board, and the page has no vertical or horizontal scroll

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

