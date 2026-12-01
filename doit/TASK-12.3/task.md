File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-12.3 - Open-Settings-over-the-table-without-pausing-the-session.md

Task TASK-12.3 - Open Settings over the table without pausing the session
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 138000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-12-01 10:49 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-12 - Tune the trainer
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (5 direct, 36 total):
├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│     │  ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│     │  │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│     │  │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│     │  │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│     │  │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│     │  │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│     │  │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│     │  ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│     │  │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│     │  └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│     │     ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│     │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│     │     ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│     │     │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│     │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│     │        ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│     │        │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│     │        └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│     ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│     │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│     │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│     │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│     │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│     │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│     │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│     ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│     ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
│     │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│     │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│     │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│     │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│     │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│     │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│     │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│     │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│     │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│     ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│     │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│     └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│        └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
├─ TASK-3.18 - Play at Realistic bot pace [completed]
│  ├─ TASK-1.9 - Let a short-stacked player call all-in [completed] (shown above)
│  └─ TASK-3.13 - Play at Rapid bot pace [completed]
│     └─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
├─ TASK-4.9 - See my session's playing time and hands-per-hour pace in the header [completed]
│  ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│  └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
└─ TASK-12.2 - Hide opponent style labels at the table [completed]
   ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
   └─ TASK-12.1 - Open Settings from Home and see the app version [completed]
      └─ TASK-2.1 - Start a game from Home through Game Config [completed]
         └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)

Dependents (5 direct, 5 total):
├─ TASK-12 - Tune the trainer [To Do]
├─ TASK-12.4 - Delete all my data after confirming [To Do]
│  └─ TASK-12 - Tune the trainer [To Do] (shown above)
├─ TASK-12.6 - Turn off automatic opening of the Hand Review panel [To Do]
│  ├─ TASK-12 - Tune the trainer [To Do] (shown above)
│  └─ TASK-12.4 - Delete all my data after confirming [To Do] (shown above)
├─ TASK-12.7 - Switch to a four-colour deck [To Do]
│  ├─ TASK-12 - Tune the trainer [To Do] (shown above)
│  └─ TASK-12.4 - Delete all my data after confirming [To Do] (shown above)
└─ TASK-12.9 - Warn me in Settings when the browser can clear my history [To Do]
   └─ TASK-12 - Tune the trainer [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want to open Settings from the Table header as an overlay, so that I can change an option mid-session without leaving or pausing my game.

The Table header (E03-S03) gets a Settings control. It opens the same Settings content as an overlay above the table; the session is neither paused (no Resume entry is created, unlike the header Home control of REQ-004.9) nor ended (no report). While the overlay is open play is frozen: bots do not act, the auto-deal timer (E03-S04) and the session clock (E04-S09) pause; closing the overlay resumes from the same point, so the table returns to exactly the same state. Changes made in the overlay apply from the next screen update (e.g. hiding style labels takes effect as soon as the overlay closes or immediately behind it). The overlay is a modal dialog: focus moves into it and returns to the Settings control on close.

## Requirements covered
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-050, REQ-057

Plan key: E12-S03 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a session during the user's turn on the turn street, When the user chooses Settings in the Table header, Then Settings is shown as an overlay above the table and the table remains rendered behind it [REQ-050.5, REQ-050.7]
- [ ] #2 Given the overlay was opened during the user's turn on the turn street, When the user closes it, Then the same hand number, street, board, stacks, pot and seat to act are shown, the user is still to act and no action was taken for the user [REQ-050.7]
- [ ] #3 Given the Settings overlay is open over a session, When the stored session is read, Then its status is active (not paused, not ended) and no Session Report exists for it [REQ-050.7]
- [ ] #4 Given style labels are shown and the overlay is open mid-hand, When the user turns 'Show opponent styles' off and closes the overlay, Then the table shows no style labels without waiting for the next hand [REQ-050.5]
- [ ] #5 Given the overlay is open, When the user presses Tab repeatedly, Then focus stays within the overlay; and When the overlay closes, Then focus returns to the Settings control in the Table header [REQ-050.7, REQ-057.2]
- [ ] #6 Given bot Ben is about to act at Realistic speed, When the user opens the Settings overlay and keeps it open for 10 s, Then no bot acts while it is open; When the overlay closes, Then Ben's action follows with the normal pacing from that point [REQ-050.8]
- [ ] #7 Given a hand ended with the Hand Review panel closed and 0.5 s of the 1.5 s auto-deal delay elapsed, When the user opens the overlay for 10 s and then closes it, Then no hand is dealt while it is open and the next hand is dealt 1.0 s after closing [REQ-050.8]
- [ ] #8 Given the header session clock shows 12:00 of playing time, When the overlay is open for 60 s and then closed, Then the clock still shows 12:00 on closing and the stored elapsed playing time excludes those 60 s [REQ-050.8]
- [ ] #9 Given a session at Rapid, When the user changes Default speed to Realistic in the Settings overlay opened from the table, Then the current session stays at Rapid (header and stored session) and the next New game's Game Config shows Realistic [REQ-012.3; from TASK-12.5 AC#4]
- [ ] #10 Given the SessionClock with ticking=false (a bot action scheduled) or the Settings overlay open, When time passes, Then no refresh timer runs and the shown time does not advance until ticking resumes; a unit test pins both the stop and the resume

Definition of Done:
--------------------------------------------------
- [ ] #1 axe reports zero serious or critical violations on the table with the Settings overlay open, in Chromium and WebKit [REQ-057.1]
- [ ] #2 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [ ] #4 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [ ] #5 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [ ] #6 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [ ] #7 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [ ] #8 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [ ] #9 No new network requests beyond the app's own files [REQ-058.1]
- [ ] #10 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [ ] #11 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [ ] #12 Story documentation is written and published to Backlog.md
- [ ] #13 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled

Implementation Notes:
--------------------------------------------------
AC added from TASK-12.5 Q-3 (overlay path of TASK-12.5 AC#4).

AC added from TASK-4.9 follow-up (doc-263: SessionClock ticking prop has no unit test; REQ-050.8 clock pause will touch the same component)

