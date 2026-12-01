File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-2.25 - Label-Game-Config-bot-rows-by-position-from-the-user-not-fixed-seat-numbers.md

Task TASK-2.25 - Label Game Config bot rows by position from the user, not fixed seat numbers
==================================================

Status: ○ To Do
Priority: Low
Type: feature
Ordinal: 280000
Created: 2026-11-29 08:51 (UTC)
Labels: dream-limit-holdem-trainer, follow-up
Milestone: m-2
Parent: TASK-2 - Launch and set up a session
References: doc-216

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 27 total):
└─ TASK-2.13 - Sit at a random seat with a random starting button [completed]
   └─ TASK-2.5 - Choose a line-up preset for the bots [completed]
      ├─ TASK-2.2 - Choose how many players sit at the table [completed]
      │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
      │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed]
      │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
      │  │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
      │  │     │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
      │  │     │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
      │  │     │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
      │  │     │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
      │  │     │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
      │  │     │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
      │  │     └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
      │  ├─ TASK-2.1 - Start a game from Home through Game Config [completed]
      │  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
      │  │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
      │  │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
      │  │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
      │  │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
      │  │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
      │  │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
      │  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
      │  │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
      │  │           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
      │  │           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
      │  │           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
      │  └─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
      │     └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
      └─ TASK-6.7 - Record an edited line-up as Custom [completed]
         └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
            ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
            │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
            │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
            │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
            ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
            │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
            └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
               └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)

Description:
--------------------------------------------------
Since TASK-2.13 the user sits at a random seat each session. Game Config still labels bot rows "Seat N" from the old fixed layout, with the user at seat 5. Those numbers no longer match the seats the bots get at the table or in stored records (TASK-2.13 Q-1 kept them unchanged on purpose). The table never shows seat numbers, so the labels now describe something the user cannot check. The storyboard numbers rows clockwise from the user. About 9 locked test files assert the current labels; they include home, game-config-lineup, game-config-players, lineup-choice, players-choice, seat-style, last-config and randomise-lineup.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given Game Config at any table size, When the bot rows are listed, Then each row is labelled by its clockwise position from the user (first row = first seat to the user's left) or carries no seat number, and no row shows a fixed table seat number
- [ ] #2 Given a started session, When the bots are seated, Then the bot in Game Config row k is the k-th bot clockwise from the user at the table
- [ ] #3 Given the label change, When the affected locked tests are updated, Then only expected label text changes and no assertion is dropped

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

