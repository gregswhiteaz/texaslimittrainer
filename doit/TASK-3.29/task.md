File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-3.29 - Keep-big-showdown-results-on-the-felt-and-off-the-seats-at-10-seat-tables.md

Task TASK-3.29 - Keep big showdown results on the felt and off the seats at 10-seat tables
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 283000
Created: 2026-11-29 15:11 (UTC)
Labels: dream-limit-holdem-trainer, follow-up
Milestone: m-2
Parent: TASK-3 - Play hands at the table

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 16 total):
└─ TASK-3.28 - Read the showdown result on the felt without cramped wrapping [completed]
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
TASK-3.28 judge findings (holdout: ~/.claude/doit-holdout/limitholdem/TASK-3.28/), both user-visible at 10 seats.
- J-1-01: any result with a Pot winners list is 412 px wide and 172-208 px tall. It overlaps the two lower side seats, whose tops are at y≈421. This already happened before TASK-3.28.
- J-1-02: results with 6 or more rows (one winner plus shown hands) overlap the user seat, and 8-9 rows run off the felt, hiding the last shown hands. Real play reaches this: in all-Calling-station 10-seat play, 0.74% of hands produced 6+ rows (max 9 in 8,000 hands); the default line-up maxed out at 5.
The result band sits inside the felt after the pot line (TASK-3.16) and stacks rows (TASK-3.28). Possible fixes: compact or collapsed rows beyond 5, a scrollable band, or placing big results elsewhere.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a 10-seat table at 1280x720 in Chromium and WebKit, When a showdown result with a Pot winners list is shown, Then the result overlaps no seat and stays inside the felt
- [ ] #2 Given a 10-seat showdown with one winner and 8 shown hands, When the result is shown at 1280x720, Then every winner and shown hand is visible or reachable, and the result overlaps no seat and stays inside the felt
- [ ] #3 Given the fix, When the existing 6-max result scenes are shown, Then their layout checks (TASK-3.16, TASK-3.28) still pass unchanged

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

