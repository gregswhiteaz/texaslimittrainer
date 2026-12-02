---
id: TASK-1.61
title: Remove the Dependabot major-version ignores once their conditions are met
status: Done
assignee: []
created_date: '2026-12-02T18:52:00Z'
updated_date: '2026-12-02T20:29:00Z'
labels:
  - chore
  - follow-up
  - wont-do
milestone: m-0
dependencies:
  - TASK-1.43
parent_task_id: TASK-1
priority: low
ordinal: 292000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Tracker for TASK-1.43 AC#2 (D-4, Q-1 auto-accepted). .github/dependabot.yml keeps two semver-major ignores, each commented with its removal condition (see the TASK-1.43 comment lines above the @types/node and typescript ignore items). They also suppress major-only Dependabot security PRs (dev dependencies only, not in the browser bundle). Check when touching dependencies: npm view typescript-eslint peerDependencies; .nvmrc / package.json engines.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given a typescript-eslint release whose typescript peer range admits TypeScript 7 (npm view typescript-eslint peerDependencies), When that is noticed, Then the typescript semver-major ignore and its TASK-1.43 comment are removed from .github/dependabot.yml and NPM_TAIL plus the typescript fragment in tests/ci/dependabot.acceptance.test.ts are updated
- [ ] #2 Given .nvmrc and package.json engines move to a Node major above 22, When that lands, Then the @types/node semver-major ignore and its comment are removed and the test updated the same way
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed as won't do by the user on 2026-12-02 when declaring coding complete. Status set to Done because the project has no Won't-do status; acceptance criteria intentionally left unticked.
<!-- SECTION:NOTES:END -->
