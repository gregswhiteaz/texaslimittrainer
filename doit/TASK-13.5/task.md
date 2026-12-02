File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-13.5 - Keep-all-my-data-on-this-device-with-no-third-party-requests.md

Task TASK-13.5 - Keep all my data on this device with no third-party requests
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 111000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-12-02 04:14 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-13 - Rely on a private offline app
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 32 total):
└─ TASK-10.1 - End the session with Leave table and see its saved report with my cash result [completed]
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
   ├─ TASK-3.9 - Keep a permanent record of every completed hand [completed]
   │  ├─ TASK-1.15 - Show and muck cards at showdown in casino order [completed]
   │  │  ├─ TASK-1.8 - Check game invariants after every playtest action [completed]
   │  │  │  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed] (shown above)
   │  │  │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
   │  │  └─ TASK-1.10 - Split the pot into side pots for unequal all-ins [completed]
   │  │     └─ TASK-1.9 - Let a short-stacked player call all-in [completed]
   │  │        └─ TASK-1.8 - Check game invariants after every playtest action [completed] (shown above)
   │  ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed]
   │  │  └─ TASK-3.3 - See every seat, the board, the pot and the button at a glance [completed] (shown above)
   │  ├─ TASK-6.7 - Record an edited line-up as Custom [completed]
   │  │  └─ TASK-6.6 - Seat bots by line-up preset with unique names [completed]
   │  │     ├─ TASK-6.3 - Face a Calling station that calls where TAG would fold or raise [completed]
   │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed]
   │  │     │     └─ TASK-6.18 - Draw bot randomness only from the replay code and seat [completed]
   │  │     │        └─ TASK-6.1 - Face TAG bots that act from the advice engine [completed] (shown above)
   │  │     ├─ TASK-6.4 - Face a Maniac that bets and raises where TAG would check or call [completed]
   │  │     │  └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │  │     └─ TASK-6.5 - Face a Rock that folds every hand outside a narrow starting range [completed]
   │  │        └─ TASK-6.2 - Vary TAG's play in mixed spots from its style data file [completed] (shown above)
   │  ├─ TASK-6.8 - Replace a busted bot with a new bot from the line-up preset [completed]
   │  │  └─ TASK-6.7 - Record an edited line-up as Custom [completed] (shown above)
   │  └─ TASK-7.12 - Enabler: shared style-stat functions for VPIP, PFR, Aggression, WTSD and W$SD [completed]
   │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed] (shown above)
   ├─ TASK-3.10 - Save the session after every hand so it can be resumed [completed]
   │  └─ TASK-3.9 - Keep a permanent record of every completed hand [completed] (shown above)
   └─ TASK-3.11 - Rebuy or leave when my stack runs out [completed]
      ├─ TASK-3.4 - See who won each hand and get the next hand dealt automatically [completed] (shown above)
      └─ TASK-3.10 - Save the session after every hand so it can be resumed [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-13 - Rely on a private offline app [To Do]

Description:
--------------------------------------------------
As a learner, I want the app to send nothing about me anywhere, so that my practice and mistakes stay private on my Mac.

No analytics, telemetry, tracking or third-party requests; no fonts, scripts or styles from CDNs. The app asks for and stores no personal information (no name, email, account, location or contact field). A Content-Security-Policy (as a meta tag in index.html, because GitHub Pages cannot set headers) restricts scripts, styles, connections and workers to the app's own origin. Fit: Playwright network log over a full session shows only same-origin requests for app files.

## Requirements covered
- REQ-058 (Should): Privacy and security — TLH Trainer shall keep all user data on the device and make no network requests other than loading and updating the app's own files from its host.

Covers: REQ-058

## Notes
React style props are applied through the CSSOM and are not blocked by style-src 'self'; avoid inline <style> injection by libraries.

Plan key: E13-S09 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a full Playwright session (launch, Game Config, 30 hands with hints and reviews, Leave table and the Session Report), When the network log is read, Then every request is same-origin for an app file and none goes to any other host [REQ-058.1]
- [ ] #2 Given the built bundle and package.json, When they are scanned, Then they contain no analytics, telemetry or tracking library and no URL of a third-party host loaded at runtime [REQ-058.1]
- [ ] #3 Given the app source, When every form field in its UI components and every stored record type is listed by an automated scan, Then none asks for or holds a name, email, account, location or contact detail [REQ-058.2]
- [ ] #4 Given the built index.html, When its Content-Security-Policy is read, Then script-src, style-src, connect-src and worker-src allow only 'self' [REQ-058.3]
- [ ] #5 Given a test page of the built app that injects a script from another origin and fetches another origin, When it runs, Then both are blocked and a CSP violation is reported [REQ-058.3]
- [ ] #6 Given the CSP is in force, When a full session runs in Chromium and WebKit, Then no CSP violation is reported by the app's own files [REQ-058.3]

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
Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. The CSP stays a meta tag in index.html.

