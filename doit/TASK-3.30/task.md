File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-3.30 - Make-the-slow-200-rapid-hands-pace-test-survive-the-user-busting.md

Task TASK-3.30 - Make the slow 200-rapid-hands pace test survive the user busting
==================================================

Status: ○ To Do
Priority: Medium
Ordinal: 284000
Created: 2026-11-29 23:31 (UTC)
Labels: follow-up, dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-3 - Play hands at the table

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 25 total):
└─ TASK-4.6 - Watch deals and chip moves animate without slowing my play [completed]
   ├─ TASK-3.13 - Play at Rapid bot pace [completed]
   │  └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
   │     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
   │        ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │        │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │        │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │        │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │        │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │        │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │        │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │        │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │        │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │        │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │        │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │        │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │        │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │        │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │        │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │        │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │        │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │        │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │        │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │        └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
   ├─ TASK-3.18 - Play at Realistic bot pace [completed]
   │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed]
   │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
   │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
   │  │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  └─ TASK-3.13 - Play at Rapid bot pace [completed] (shown above)
   └─ TASK-4.5 - See each player's bet as chips in front of their seat [completed]
      ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
      ├─ TASK-3.8 - See each side pot and who wins it [completed]
      │  ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
      │  │  └─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
      │  └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
      └─ TASK-4.4 - Play on a table, rail, chips and dealer button drawn in code [completed]
         └─ TASK-3.16 - Play on a branded table that fits a 1280 x 720 window [completed]
            ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
            └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)

Description:
--------------------------------------------------
The locked slow test '200 rapid hands with a folding user finish in under 60 minutes' (e2e/rapid-pace.spec.ts, owned by TASK-3.13/TASK-3.27) plays an always-folding user. The user busts around hand 160-200, the 'Out of chips' Rebuy dialog appears and the test stalls. Reproduced twice in the TASK-4.6 judge run (hand 168 and hand 194). Pace itself is well above the bar. Found by the TASK-4.6 judge (J-1-01).

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the slow pace suite runs (TLH_SLOW_TESTS=1) When the always-folding user runs out of chips before hand 200 Then the test handles the Rebuy dialog (rebuys) and continues to 200 hands without stalling
- [ ] #2 Given the test is fixed When it is run three times in a row locally Then it passes every time, with its 60-minute bound and hand count unchanged (no assertion loosened)

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

