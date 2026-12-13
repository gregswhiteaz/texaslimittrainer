File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-15.6 - Make-advanceToHands-Deal-next-hand-click-opt-in.md

Task TASK-15.6 - Make advanceToHand's Deal next hand click opt-in
==================================================

Status: ○ To Do
Priority: Medium
Ordinal: 294000
Created: 2026-12-12 20:01 (UTC)
Labels: follow-up, dream-tlh-fixes-and-prefs
Milestone: m-4
Parent: TASK-15 - Fold preflop and get feedback
References: doc-292

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 1 total):
└─ TASK-15.2 - Open the Hand Review after a wrong lone preflop fold [completed]

Description:
--------------------------------------------------
TASK-15.2 (REQ-104) made a wrong lone preflop fold hold the deal, so the shared e2e helper advanceToHand (e2e/support/hand-records.ts) now always clicks Deal next hand when it is shown. Journeys that assert a hand deals on by itself (e.g. the save-failed Retry ones) can therefore no longer fail if a hand is wrongly held. Judge finding J-1-01 in doit/TASK-15.2/judge/round-1.json.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given advanceToHand is called without an opt-in, When the next hand is held for Deal next hand, Then the helper fails instead of clicking through
- [ ] #2 Given the save-failed hand-9 journeys and the opt-in kill specs, When they reach a wrong lone fold held for Deal next hand, Then they pass by opting in to the click
- [ ] #3 Given the full npm run e2e and the two kill specs under TLH_SLOW_TESTS=1, When run, Then all pass with no assertion removed

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

