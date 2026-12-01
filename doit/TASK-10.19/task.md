File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-10.19 - Group-thousands-in-every-amount-on-the-Report-Statistics-and-Game-Config-screens.md

Task TASK-10.19 - Group thousands in every amount on the Report, Statistics and Game Config screens
==================================================

Status: ○ To Do
Priority: Low
Type: feature
Ordinal: 282000
Created: 2026-11-29 14:16 (UTC)
Labels: dream-limit-holdem-trainer, follow-up
Milestone: m-2
Parent: TASK-10 - Read the session report
References: doc-221

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 15 total):
└─ TASK-3.19 - Read every amount as US dollars in English [completed]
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

Description:
--------------------------------------------------
TASK-3.19 added src/table/money.ts (groupDigits/dollars/chips, locale-independent). The Table now reads $1,240 and 1,500 chips, but the Session Report (session-report.ts), Statistics, Game Config and the playtest CLI still print amounts as $1240. REQ-060.4 asks for US dollars with thousands separators throughout. Session results and totals can pass $1,000, so the user can see ungrouped amounts on those screens.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a Session Report whose result is +$1,240 and a stake list including amounts of $1,000 or more, When the report and Game Config are shown, Then every amount of 1,000 or more reads with thousands separators (e.g. "$1,240") and none is ungrouped
- [ ] #2 Given the Statistics screen with totals of 1,000 or more, When it is shown, Then every amount and count uses the same grouping as the Table (money.ts / groupDigits)
- [ ] #3 Given a sit-and-go report, When it is shown, Then chip amounts are grouped and carry no $ sign

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

