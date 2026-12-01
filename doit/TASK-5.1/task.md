File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-5.1 - Start-a-sit-and-go-where-every-player-has-1500-chips.md

Task TASK-5.1 - Start a sit-and-go where every player has 1,500 chips
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 104000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-11-21 19:58 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-5 - Play a sit-and-go
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 37 total):
├─ TASK-1.16 - Move the button and blinds past busted seats [completed]
│  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed]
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
│  ├─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│  │  └─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
│  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│  ├─ TASK-1.14 - Allow short all-in bets and raises under the half-bet reopening rule [completed]
│  │  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│  │  └─ TASK-1.12 - Cap each street at one bet plus three raises [completed]
│  │     └─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed] (shown above)
│  └─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│     ├─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│     └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed] (shown above)
├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
│  └─ TASK-2.3 - Choose the stake for a cash game [completed]
│     └─ TASK-2.1 - Start a game from Home through Game Config [completed]
│        └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│           ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│           ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│           │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│           └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│              ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│              ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│              │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│              └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│                 ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│                 │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│                 └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
└─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
   └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
      ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed] (shown above)
      ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
      │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
      │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
      │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
      ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
      │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
      │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
      │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
      │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
      │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
      │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
      │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
      │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
      │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
      ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
      │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
      └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
         └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)

Dependents (4 direct, 11 total):
├─ TASK-5 - Play a sit-and-go [To Do]
├─ TASK-5.2 - Leave a busted bot's seat empty for the rest of the sit-and-go [To Do]
│  ├─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  ├─ TASK-5.7 - Finish a sit-and-go by busting or winning all the chips and see my finishing position [To Do]
│  │  ├─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  │  ├─ TASK-5.3 - Read every sit-and-go chip amount without a $ sign [To Do]
│  │  │  └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  │  ├─ TASK-5.8 - See results when I bust in a sit-and-go with the review open [To Do]
│  │  │  └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  │  ├─ TASK-5.9 - See my last sit-and-go's finishing position in the Home snapshot [To Do]
│  │  │  └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  │  └─ TASK-5.11 - Leave a sit-and-go early and get my finishing position [To Do]
│  │     └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
│  └─ TASK-5.10 - Prove the sit-and-go structure over the 1,000,000-hand invariant run [To Do]
│     └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
├─ TASK-5.3 - Read every sit-and-go chip amount without a $ sign [To Do] (shown above)
└─ TASK-5.4 - Raise the sit-and-go limits every 10 hands on the published schedule [To Do]
   ├─ TASK-5 - Play a sit-and-go [To Do] (shown above)
   ├─ TASK-5.5 - See the current level, its limits and hands to the next level in the header [To Do]
   │  ├─ TASK-5 - Play a sit-and-go [To Do] (shown above)
   │  └─ TASK-5.6 - See the level on Home's Resume entry for a paused sit-and-go [To Do]
   │     └─ TASK-5 - Play a sit-and-go [To Do] (shown above)
   └─ TASK-5.10 - Prove the sit-and-go structure over the 1,000,000-hand invariant run [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to start a sit-and-go in which every player begins with 1,500 chips, so that I can practise tournament-style play where everyone starts equal.

Game Config already passes game type Sit-and-go with no stake (E02-S04). This story makes Start game play the sit-and-go structure: the engine receives a sit-and-go table definition instead of a cash stake; every player (user and bots) starts with 1,500 chips at level 1 (small bet 20, big bet 40, blinds 10/20). There is no buy-in and no rebuy in a sit-and-go. The session record (E03-S11) stores game type sit-and-go and the starting player count. The playtest CLI's `--game sng` option (E01) plays successive sit-and-gos with this structure, each starting fresh, until the requested number of hands is reached. Rising limits are E05-S02, empty seats E05-S04, finishing E05-S05.

## Requirements covered
- REQ-008 (Should): Sit-and-go structure — In a sit-and-go, every player shall start with 1,500 chips, the limits shall rise every 10 hands following the published schedule, and the sit-and-go shall end when one player holds all chips.

Covers: REQ-008

## Notes
Model the sit-and-go as a table definition with a level schedule so E05-S02 only adds levels. PlayerView must expose game type and the current level's big bet (E07-S17 needs both).

Plan key: E05-S01 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given Game Config with Sit-and-go and 6 players chosen, When the user chooses Start game, Then the Table opens with the user and 5 bots each holding 1,500 chips and the first hand posts blinds of 10 and 20 [REQ-008.1, REQ-008.2]
- [ ] #2 Given each table size from 2 to 10, When a sit-and-go starts, Then every seated player holds exactly 1,500 chips before the first hand [REQ-008.1]
- [ ] #3 Given a sit-and-go has started, When the session record is read, Then it holds game type sit-and-go, the starting player count and no stake or buy-in [REQ-008.1, REQ-008.6]
- [ ] #4 Given `npm run playtest -- --game sng --size 6 --hands 10000 --seed 42`, When it runs, Then every sit-and-go it plays starts with 1,500 chips per player, the chips at each table always total 9,000, zero invariant violations are reported and it exits 0 [REQ-008.1]
- [ ] #5 Given the same sit-and-go playtest seed and options, When it is run twice, Then the two outputs are byte-identical [REQ-008.1]
- [ ] #6 Given the sit-and-go level constants, When the engine and playtest set up a sit-and-go, Then HandConfig/PlayerView carry game type and level, and the playtest's SNG_STAKES/SNG_STARTING_CHIPS are merged with src/table/session.ts SIT_AND_GO_LEVEL_1/SIT_AND_GO_STARTING_CHIPS (one source of truth)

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
Follow-up from TASK-1.5 (doc-13): PlayerView cannot show game type or sit-and-go level until HandConfig carries them; add both to HandConfig and PlayerView here.

AC added from TASK-2.4 follow-up

