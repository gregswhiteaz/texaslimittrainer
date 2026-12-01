File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-6.32 - Make-TAG-beat-a-table-of-five-Maniacs.md

Task TASK-6.32 - Make TAG beat a table of five Maniacs
==================================================

Status: ◒ In Progress
Priority: High
Type: feature
Ordinal: 279000
Assignee: @claude
Created: 2026-11-29 04:20 (UTC)
Updated: 2026-11-29 05:44 (UTC)
Labels: dream-limit-holdem-trainer, follow-up
Milestone: m-2
Parent: TASK-6 - Face distinct opponents
References: dreams/limit-holdem-trainer/requirements.md, doit/TASK-6.12/spec.md

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 24 total):
└─ TASK-6.12 - Prove TAG beats tables of each weaker style [completed]
   ├─ TASK-6.10 - Report each bot's BB/100 with a 95% confidence interval [completed]
   │  └─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
   │     └─ TASK-6.7 - Record an edited line-up as Custom [completed]
   │        └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
   │           ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
   │           │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
   │           │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
   │           │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
   │           │           ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
   │           │           │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
   │           │           │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
   │           │           │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
   │           │           │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
   │           │           │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
   │           │           │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
   │           │           │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │           │           ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
   │           │           │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
   │           │           └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
   │           │              ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
   │           │              │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
   │           │              └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
   │           ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
   │           │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │           └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
   │              └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   └─ TASK-6.17 - Keep Calling station and Maniac bots inside their style bands [completed]
      └─ TASK-7.8 - Recommend betting or raising for value [completed]
         └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
            └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)

Description:
--------------------------------------------------
Split from TASK-6.12 (autopilot Q-3, 2026-11-28). REQ-030.2 requires TAG to win at a positive rate against five Maniacs, but at seed 42 over 100,000 6-max hands TAG measured -3.85 BB/100 (lower 95% bound -5.08). Diagnosis (10,000 hands): TAG folds preflop 89% and bleeds blinds (-12.1 BB/100), wins +21.8 at showdown, but loses -7.8 folding on the turn and -4.2 on the river, folding 48% facing a turn bet. Cause: the advice range model drops air from a bettor's range (KEEP, src/advice/ranges.ts:62-67), so a Maniac's bets read as strong. REQ-029.2 forbids bots using observed stats, so the fix must change the shared advice rules, which also changes the user's advice and all four bots. A scratch change (bet keeps all classes, raise also keeps pairs) moved TAG from -2.46 to +2.01 over 10,000 hands, short of the ~+5 needed. TASK-6.25 (doc-130) found the Maniac cannot be made to lose while staying inside its bands. If tuning cannot reach the bar without breaking the bands or golden spots, revising REQ-030.2 is a requirements-level choice for the user.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac`, When it completes, Then TAG's BB/100 lower 95% bound is above 0 [REQ-030.2]
- [ ] #2 Given the advice or TAG changes made for this story, When the style-band checks run on seeds 42, 7 and 1234 and the golden-spot suite runs, Then every band holds and every golden spot passes
- [ ] #3 Given each changed advice or range rule, When the story doc is read, Then it states the rule change and its justification [REQ-061.2]
- [ ] #4 Given the five-Rocks and five-Calling-stations strength runs from TASK-6.12, When they are re-run after the change, Then TAG's lower 95% bound is still above 0 for both [REQ-030.1, REQ-030.3]
- [ ] #5 Given tuning cannot meet AC#1 without breaking AC#2, When that is shown with measurements, Then the user decides whether to revise REQ-030.2 and the decision is recorded

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

Implementation Notes:
--------------------------------------------------
doit: parked — needs the user's requirements decision (AC#5): no advice-rule change both beats 5 Maniacs and keeps golden spots/REQ-035.5/REQ-046 WTSD green (v1 passes 100k +2.75, CI +1.30..+4.20, bands OK, but flips 13 golden spots and WTSD 63.5%); Maniac-only retunes break the TAG aggression band. Recommended: option B, reword REQ-030.2 to report-only (no pass bar). Alternatives A (adopt v1 + re-author golden spots + WTSD fix), B2 (lowered bar), C (Maniac retune, measured not viable). See doit/TASK-6.32/spec.md and probe table.

