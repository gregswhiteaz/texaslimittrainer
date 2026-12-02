File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-1.43 - Lift-the-temporary-Dependabot-major-version-ignores-when-they-are-no-longer-needed.md

Task TASK-1.43 - Lift the temporary Dependabot major-version ignores when they are no longer needed
==================================================

Status: ◒ In Progress
Priority: Low
Type: chore
Ordinal: 203000
Assignee: @claude
Created: 2026-11-20 00:29 (UTC)
Updated: 2026-12-02 17:22 (UTC)
Labels: dream-limit-holdem-trainer, follow-up
Milestone: m-0
Parent: TASK-1 - Prove the game headlessly
References: doc-36

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 4 total):
└─ TASK-1.36 - Tune Dependabot so its PRs match the runtime and peer pins [completed]
   └─ TASK-1.24 - Protect main and keep CI action pins current [completed]
      └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
         └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]

Description:
--------------------------------------------------
Follow-up from TASK-1.36 (security MINOR, code MINOR). The semver-major ignores for @types/node and typescript are an interim workaround: they also suppress major-only security PRs. They should be removed once typescript-eslint supports the next TypeScript major or the project moves off Node 22, and the pinning test should match the block exactly.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given .github/dependabot.yml, When it is read, Then a comment next to each major-version ignore names this task and the condition for removing it
- [ ] #2 Given typescript-eslint publishes support for the next TypeScript major (or .nvmrc/engines move off Node 22), When that is noticed, Then the matching ignore is removed and the test updated
- [ ] #3 Given the TASK-1.36 assertion in tests/ci/dependabot.acceptance.test.ts (approved cross-story edit, unlock under TASK-1.24), When it runs, Then it compares the whole npm groups/ignore tail to the exact expected block instead of fragments

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

Implementation Plan:
--------------------------------------------------
1. Comment above each semver-major ignore in .github/dependabot.yml naming TASK-1.43 and its removal condition
2. tests/ci/dependabot.acceptance.test.ts: exact NPM_TAIL toBe (groups→end), fragment updated for the comment; no assertion removed
3. AC#2 (remove ignores) not met today; stays unticked, proof moves to a tracker chore (D-4)

Full spec: doit/TASK-1.43/spec.md

Implementation Notes:
--------------------------------------------------
Build: TASK-1.43 comments above both semver-major ignores; exact NPM_TAIL assertion added (mutation-proved); AC#2 re-checked, still not met; gate PASS. Paused before review while main CI is fixed (TASK-1.60).

