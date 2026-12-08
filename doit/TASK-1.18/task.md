File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-1.18 - Deploy-the-app-to-GitHub-Pages-from-main-when-all-checks-pass.md

Task TASK-1.18 - Deploy the app to GitHub Pages from main when all checks pass
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 109000
Created: 2026-11-17 22:46 (UTC)
Updated: 2026-12-08 17:27 (UTC)
Labels: dream-limit-holdem-trainer
Milestone: m-2
Parent: TASK-1 - Prove the game headlessly
References: dreams/limit-holdem-trainer/requirements.md
Documentation: doc-1, doc-2

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 9 total):
├─ TASK-1.8 - Check game invariants after every playtest action [completed]
│  ├─ TASK-1.6 - Run seeded bot-only hands from the command line [completed]
│  │  └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
│  │     └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
│  │        ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
│  │        │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
│  │        │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
│  │        └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
│  │           └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
│  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)
└─ TASK-13.18 - Serve the app and its offline/install files from the GitHub Pages base path [completed]

Dependents (1 direct, 1 total):
└─ TASK-1 - Prove the game headlessly [completed]

Description:
--------------------------------------------------
As a learner, I want each green build of main published to GitHub Pages, so that I always open the latest working version of the trainer.

The GitHub Actions workflow deploys the `npm run build` output to GitHub Pages only from the main branch and only when lint, typecheck, tests, the 10,000-hand playtest and the build all pass.

## Requirements covered
- REQ-064 (Should): Continuous integration and deployment — On every push to GitHub, a GitHub Actions workflow shall run lint, typecheck, tests, a 10,000-hand playtest and the build, and on the main branch shall deploy the build to GitHub Pages when all pass.

Covers: REQ-064

## Notes
Set Vite `base` to the Pages path; service-worker scope is handled by E13.

Plan key: E01-S18 · Dream: limit-holdem-trainer

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a push to main where lint, typecheck, tests, the 10,000-hand playtest and the build all pass, When the workflow finishes, Then the build is deployed to GitHub Pages [REQ-064.3]
- [ ] #2 Given a push to main where any check fails, When the workflow finishes, Then no deployment happens [REQ-064.3]
- [ ] #3 Given a push to another branch or a pull request where all checks pass, When the workflow finishes, Then no deployment happens [REQ-064.3]
- [ ] #4 Given the deployed site, When https://gregswhiteaz.github.io/texaslimittrainer/ is opened, Then the browser tab shows the TLH Trainer icon and no request goes to https://gregswhiteaz.github.io/favicon.ico (index.html links an icon under the base path)
- [ ] #5 Given the site is live, When README.md and docs/ui/install.md are read, Then they give the published URL instead of saying the app is not published anywhere
- [ ] #6 Given the deployed site, When https://gregswhiteaz.github.io/texaslimittrainer (no trailing slash) is opened, Then it reaches the app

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
WON'T DO — user decision 2026-12-01 (decision-10): the repo will be private and the app is not published. Deployment clauses of REQ-064 (REQ-064.2 deploy on main, REQ-064.3 deploy only when checks pass) are dropped; CI checks on every push remain. Left in To Do only because the project has no Won't-do status; autopilot must not pick it.

Closed as won't do by the user on 2026-12-02 when declaring coding complete. Status set to Done because the project has no Won't-do status; acceptance criteria intentionally left unticked.

REOPENED 2026-12-08 by the user (decision-12 supersedes decision-10): publish to https://gregswhiteaz.github.io/texaslimittrainer/. REQ-064.2/064.3 deploy clauses are back in scope. Depends on TASK-13.18, which makes the build work under the /texaslimittrainer/ base path. The repo must stay public for free GitHub Pages; the Pages source (GitHub Actions) is set in the repo settings.

AC#4-#6 added from TASK-13.18 follow-ups (doc-285): J-1-01 favicon at site root, published-wording in docs, trailing-slash URL.

