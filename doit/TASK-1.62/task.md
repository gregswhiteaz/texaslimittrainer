File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-1.62 - Stabilise-the-WebKit-last-config-invalid-record-e2e-test.md

Task TASK-1.62 - Stabilise the WebKit last-config invalid-record e2e test
==================================================

Status: ○ To Do
Priority: Medium
Ordinal: 295000
Created: 2026-12-12 20:52 (UTC)
Labels: follow-up, dream-tlh-fixes-and-prefs, ci
Milestone: m-4
Parent: TASK-1 - Prove the game headlessly
References: doc-293

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 1 total):
└─ TASK-14.1 - Face-down cards show the Blue cross-hatch back [completed]

Description:
--------------------------------------------------
e2e/last-config.spec.ts:345 ('an invalid stored last configuration shows the defaults…') failed on WebKit in CI run 49022653605 (branch doit/TASK-14.1): it expected one 'Last configuration could not be read' console error and got two. It passed on a re-run and 5/5 locally, so it is a flake in a code check — it can turn main red.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the invalid-stored-last-configuration journey, When it runs 20 times in WebKit (--repeat-each=20), Then it passes every time
- [ ] #2 Given the journey's console-error assertion, When the fix is made, Then it still fails if no 'Last configuration could not be read' error is logged (no assertion weakened to 'any number')
- [ ] #3 Given the cause of the second error, When investigated, Then it is either fixed in the app (one read, one error) or the test explains why two reads are correct and asserts the exact count

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

