File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-5.12 - End-a-finished-sit-and-go-that-was-left-before-its-report-opened.md

Task TASK-5.12 - End a finished sit-and-go that was left before its report opened
==================================================

Status: ○ To Do
Priority: Low
Ordinal: 285000
Created: 2026-11-30 07:42 (UTC)
Labels: follow-up, dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-5 - Play a sit-and-go

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 58 total):
└─ TASK-5.9 - See my last sit-and-go's finishing position in the Home snapshot [completed]
   ├─ TASK-2.16 - See a snapshot of my last session on Home and reopen its report [completed]
   │  ├─ TASK-2.1 - Start a game from Home through Game Config [completed]
   │  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
   │  │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │  │     │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │  │     │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │  │     │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │  │     │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │  │     │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │  │     │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
   │  │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
   │  │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │  │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │  │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │  │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │  │           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │  │           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │  │           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │  ├─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
   │  │  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
   │  │  │  ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
   │  │  │  └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
   │  │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
   │  │  │  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
   │  │  │  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
   │  │  │  │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
   │  │  │  │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  │  │  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
   │  │  │  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
   │  │  │  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
   │  │  │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
   │  │  │  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
   │  │  │  ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
   │  │  │  │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
   │  │  │  │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
   │  │  │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
   │  │  │  │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
   │  │  │  │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
   │  │  │  │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
   │  │  │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │  │  │  │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
   │  │  │  │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │  │  │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
   │  │  │  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
   │  │  │  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
   │  │  │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
   │  │  ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
   │  │  │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
   │  │  └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
   │  │     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
   │  │     └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
   │  ├─ TASK-10.4 - See my hands played and error rates per 100 hands in the report [completed]
   │  │  ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed]
   │  │  │  ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
   │  │  │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
   │  │  │  │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
   │  │  │  │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │  │  │  │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
   │  │  │  │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
   │  │  │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   │  │  │  │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
   │  │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   │  │  │  └─ TASK-7.15 - Prove advice is identical for identical decisions [completed]
   │  │  │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
   │  │  │     ├─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
   │  │  │     │  └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
   │  │  │     ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed] (shown above)
   │  │  │     └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
   │  │  │        ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
   │  │  │        └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
   │  │  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
   │  └─ TASK-10.8 - See my three most costly leaks first [completed]
   │     └─ TASK-10.5 - See my postflop leaks with evidence and a one-sentence fix [completed]
   │        ├─ TASK-3.12 - Record the advice and grade for each of my decisions with the hand [completed] (shown above)
   │        └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)
   └─ TASK-5.7 - Finish a sit-and-go by busting or winning all the chips and see my finishing position [completed]
      ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
      ├─ TASK-5.2 - Leave a busted bot's seat empty for the rest of the sit-and-go [completed]
      │  ├─ TASK-5.1 - Start a sit-and-go where every player has 1,500 chips [completed]
      │  │  ├─ TASK-1.16 - Move the button and blinds past busted seats [completed]
      │  │  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
      │  │  │  ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed] (shown above)
      │  │  │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
      │  │  │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
      │  │  │  ├─ TASK-1.14 - Allow short all-in bets and raises under the half-bet reopening rule [completed]
      │  │  │  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
      │  │  │  │  └─ TASK-1.12 - Cap each street at one bet plus three raises [completed]
      │  │  │  │     └─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed] (shown above)
      │  │  │  └─ TASK-1.15 - Show and muck cards at showdown in casino order [completed] (shown above)
      │  │  ├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
      │  │  │  └─ TASK-2.3 - Choose the stake for a cash game [completed]
      │  │  │     └─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
      │  │  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
      │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed] (shown above)
      │  └─ TASK-10.6 - See my preflop leaks by position group [completed]
      │     └─ TASK-10.5 - See my postflop leaks with evidence and a one-sentence fix [completed] (shown above)
      └─ TASK-10.12 - See my sit-and-go finishing position in the report [completed]
         └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)

Description:
--------------------------------------------------
If the user presses Home or closes the tab within the 1.5 s between a sit-and-go's final hand and its Session Report (TASK-5.7 A-3), the session keeps its finishingPosition but is never ended. No Session Report is ever written, so the Home snapshot never shows that sit-and-go and its report can't be opened. Statistics still count it. Found during TASK-5.7/TASK-5.9.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a sit-and-go whose final hand stored a finishing position but whose session was never ended (the user pressed Home within 1.5 s), When Home next loads, Then that session is ended with its Session Report written, and Home's Last session panel shows its Result
- [ ] #2 Given that session has been ended this way, When Home loads again, Then it is not ended a second time and no second Session Report exists for it

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

