---
id: TASK-1.43
title: >-
  Lift the temporary Dependabot major-version ignores when they are no longer
  needed
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-20T00:29:00Z'
updated_date: '2026-12-02T18:53:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-0
dependencies:
  - TASK-1.36
references:
  - doc-36
documentation:
  - doc-284
parent_task_id: TASK-1
priority: low
type: chore
ordinal: 203000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up from TASK-1.36 (security MINOR, code MINOR). The semver-major ignores for @types/node and typescript are an interim workaround: they also suppress major-only security PRs. They should be removed once typescript-eslint supports the next TypeScript major or the project moves off Node 22, and the pinning test should match the block exactly.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given .github/dependabot.yml, When it is read, Then a comment next to each major-version ignore names this task and the condition for removing it
- [ ] #2 Given typescript-eslint publishes support for the next TypeScript major (or .nvmrc/engines move off Node 22), When that is noticed, Then the matching ignore is removed and the test updated
- [x] #3 Given the TASK-1.36 assertion in tests/ci/dependabot.acceptance.test.ts (approved cross-story edit, unlock under TASK-1.24), When it runs, Then it compares the whole npm groups/ignore tail to the exact expected block instead of fragments
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Comment above each semver-major ignore in .github/dependabot.yml naming TASK-1.43 and its removal condition
2. tests/ci/dependabot.acceptance.test.ts: exact NPM_TAIL toBe (groups→end), fragment updated for the comment; no assertion removed
3. AC#2 (remove ignores) not met today; stays unticked, proof moves to a tracker chore (D-4)

Full spec: doit/TASK-1.43/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: TASK-1.43 comments above both semver-major ignores; exact NPM_TAIL assertion added (mutation-proved); AC#2 re-checked, still not met; gate PASS. Paused before review while main CI is fixed (TASK-1.60).

Judge r1: SPEC-01 and SPEC-02 PASS (mutations prove the exact tail pins), SPEC-03 (AC#2) manual/external — condition re-checked 2026-12-02 still not met (typescript-eslint peer <6.1.0, TypeScript latest 7.0.2; Node 22). verdict.py exits 1 only because it counts 'manual' as not-pass; orchestrator ticked exactly the judge-proven ACs. Judged on local evidence (GitHub Actions outage).

Step 6a / D-4: AC#2 proof moved to tracker TASK-1.61.

Autopilot stopped 2026-12-02: judged and documented (doc-284) on branch doit/TASK-1.43, NOT merged — GitHub Actions major outage, main CI for 6f7e35af (TASK-1.60 merge) never started. To finish: once Actions recovers and main is green, set Done, run doit metrics, remove doit/.active, commit 'docs + done', merge doit/TASK-1.43 into main, push, watch CI, prune.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a removal-condition comment above each semver-major Dependabot ignore (@types/node, typescript) and an exact NPM_TAIL assertion in tests/ci/dependabot.acceptance.test.ts (mutation runs prove it fails; no assertion removed). AC#2 condition not met on 2026-12-02 (typescript-eslint peer range <6.1.0, TypeScript latest 7.0.2, Node 22), so both ignores stay and AC#2 stays unticked; its proof moved to tracker TASK-1.61. Verified locally only (GitHub Actions outage): npm test 2045 passed, lint and typecheck clean; judge SPEC-01/02 PASS, SPEC-03 external. Review Q-1 (auto-accepted tracker approach) and the assumptions A-1..A-4. Risk: the ignores also hold back major-only security PRs for these two dev dependencies (accepted, owned by TASK-1.61).
<!-- SECTION:FINAL_SUMMARY:END -->
