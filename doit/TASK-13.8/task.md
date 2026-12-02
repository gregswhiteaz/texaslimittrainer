File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-13.8 - Get-new-versions-at-the-next-launch-never-mid-session.md

Task TASK-13.8 - Get new versions at the next launch, never mid-session
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 129000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-12-02 05:11 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-13 - Rely on a private offline app
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 56 total):
├─ TASK-13.4 - Use every screen offline after the first visit [completed]
│  ├─ TASK-8.1 - Ask for a hint and see the recommended action with its numbers and reason [completed]
│  │  ├─ TASK-3.2 - Choose only legal actions with their exact amounts [completed]
│  │  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed]
│  │  │     ├─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │  │     │  └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │  │     │     ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │  │     │     │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │  │     │     │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │  │     │     └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │  │     │        └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  │  │     ├─ TASK-3.5 - Read big-index cards drawn in code [completed]
│  │  │     │  └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed] (shown above)
│  │  │     └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed]
│  │  │        ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │  │        ├─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
│  │  │        │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed] (shown above)
│  │  │        └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed]
│  │  │           ├─ TASK-7.1 - Compute a hand's equity against opponent hands [completed]
│  │  │           │  └─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed] (shown above)
│  │  │           └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  │  ├─ TASK-3.6 - Keep the table responsive while bots and advice compute [completed]
│  │  │  └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│  │  ├─ TASK-7.10 - Explain every recommendation in plain English with its numbers [completed]
│  │  │  ├─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
│  │  │  │  └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed] (shown above)
│  │  │  ├─ TASK-7.8 - Recommend betting or raising for value [completed]
│  │  │  │  └─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed]
│  │  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│  │  │  └─ TASK-7.9 - Count implied odds for drawing hands [completed]
│  │  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│  │  └─ TASK-7.13 - Adjust opponent ranges to their observed play after 30 hands [completed]
│  │     ├─ TASK-7.5 - Estimate each opponent's range from their actions in the hand [completed] (shown above)
│  │     └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
│  │        └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
│  ├─ TASK-9.1 - Review each decision of the hand I just played [completed]
│  │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
│  │  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed]
│  │  │     ├─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
│  │  │     └─ TASK-3.5 - Read big-index cards drawn in code [completed] (shown above)
│  │  └─ TASK-7.4 - Grade a decision as Correct, Minor error or Major error [completed]
│  │     └─ TASK-7.3 - Recommend call or fold after the flop from equity and pot odds [completed] (shown above)
│  └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
│     ├─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
│     ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
│     │  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
│     │  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│     │  │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
│     │  │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│     │  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
│     │  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
│     │  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
│     │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│     │  ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
│     │  │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
│     │  │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
│     │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
│     │  │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
│     │  │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
│     │  │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
│     │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│     │  │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
│     │  │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
│     │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
│     │  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
│     │  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed] (shown above)
│     ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
│     │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
│     └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
│        ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
│        └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
└─ TASK-13.6 - Migrate my stored data in order when a new version changes the schema [completed]
   ├─ TASK-2.10 - Pre-fill Game Config from my last session [completed]
   │  ├─ TASK-2.4 - Choose Cash game or Sit-and-go [completed]
   │  │  └─ TASK-2.3 - Choose the stake for a cash game [completed]
   │  │     └─ TASK-2.1 - Start a game from Home through Game Config [completed]
   │  │        └─ TASK-3.1 - Play a complete hand against TAG bots at a default 6-max table in the browser [completed] (shown above)
   │  └─ TASK-2.8 - Change the style of one bot seat [completed]
   │     └─ TASK-2.5 - Choose a line-up preset for the bots [completed]
   │        ├─ TASK-2.2 - Choose how many players sit at the table [completed]
   │        │  ├─ TASK-1.11 - Play heads-up hands with heads-up blinds and order [completed]
   │        │  │  └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
   │        │  ├─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
   │        │  └─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed] (shown above)
   │        └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
   ├─ TASK-2.12 - See a branded splash while the app loads [completed]
   │  └─ TASK-2.1 - Start a game from Home through Game Config [completed] (shown above)
   ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
   ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)
   ├─ TASK-4.3 - Keep the action log collapsed or expanded as I left it [completed]
   │  └─ TASK-4.1 - Follow every action of the hand in an action log [completed]
   │     └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
   └─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed] (shown above)

Dependents (2 direct, 2 total):
├─ TASK-13 - Rely on a private offline app [To Do]
└─ TASK-13.11 - Prove every screen passes automated accessibility checks [To Do]
   └─ TASK-13 - Rely on a private offline app [To Do] (shown above)

Description:
--------------------------------------------------
As a learner, I want new versions applied only when I next launch the app, so that an update never changes the app in the middle of my session.

When a newer version is deployed, the service worker downloads it in the background while the app runs; the new version waits and is activated only on the next launch (no skipWaiting while a client is open; no forced reload). On the first launch of the new version, migrations run first (E13-S04), then Home shows 'Updated to version <x>' (the version string from E12-S01) once; the last-run version is stored in app meta so the notice is not repeated.

## Requirements covered
- REQ-065 (Should): Install, offline and updates — After the first visit, TLH Trainer shall run fully offline, and when a newer version is deployed it shall apply the update at the next launch and tell the user which version they are on.

Covers: REQ-065

## Notes
E2E: serve build N, load, deploy build N+1 to the same origin, assert the waiting worker, relaunch.

Plan key: E13-S08 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given version N is running with a session at the table and version N+1 is deployed, When the service worker detects it, Then N+1 is downloaded in the background and the running app stays on version N with no reload until it is closed [REQ-065.2]
- [ ] #2 Given version N+1 was downloaded during a session, When the user plays 10 more hands, Then every hand is played by version N and the session continues without interruption [REQ-065.2]
- [ ] #3 Given version N+1 was downloaded, When the app is closed and launched again, Then version N+1 runs and Settings shows its version [REQ-065.2]
- [ ] #4 Given the first launch of version N+1 after an update from N, When Home opens, Then it shows "Updated to version N+1" with the actual version number [REQ-065.3]
- [ ] #5 Given the update notice was shown once, When the app is launched again on the same version, Then Home does not show the notice [REQ-065.3]
- [ ] #6 Given a fresh install of version N+1 with no earlier version, When Home opens, Then no update notice is shown [REQ-065.3]
- [ ] #7 Given the stored database is newer than the running build (VersionError on open, e.g. an older cached build after an update), When the app launches, Then it does not show Home over failing storage but tells the user to reload to get the latest version, and writes nothing
- [ ] #8 Given the service worker installs a new version, When it fetches the precache files, Then each request bypasses the browser HTTP cache (cache: 'reload'), so a host with a long max-age can never produce a cache that mixes files from two builds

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
AC added from TASK-13.7 follow-up (doc-257: VersionError/blocked/timeout opens still show Home with failing storage)

Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. (Unblocked transitively via TASK-13.4.)

AC added from TASK-13.4 follow-up (review r1 MINOR: install fetches went through the HTTP cache).

