---
id: TASK-3.30
title: Make the slow 200-rapid-hands pace test survive the user busting
status: Done
assignee:
  - '@claude'
created_date: '2026-11-29T23:31:00Z'
updated_date: '2026-11-30T01:14:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-4.6
documentation:
  - doc-229
parent_task_id: TASK-3
priority: medium
ordinal: 284000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The locked slow test '200 rapid hands with a folding user finish in under 60 minutes' (e2e/rapid-pace.spec.ts, owned by TASK-3.13/TASK-3.27) plays an always-folding user. The user busts around hand 160-200, the 'Out of chips' Rebuy dialog appears and the test stalls. Reproduced twice in the TASK-4.6 judge run (hand 168 and hand 194). Pace itself is well above the bar. Found by the TASK-4.6 judge (J-1-01).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the slow pace suite runs (TLH_SLOW_TESTS=1) When the always-folding user runs out of chips before hand 200 Then the test handles the Rebuy dialog (rebuys) and continues to 200 hands without stalling
- [x] #2 Given the test is fixed When it is run three times in a row locally Then it passes every time, with its 60-minute bound and hand count unchanged (no assertion loosened)
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Add rebuyButton locator (Out of chips dialog)
2. toNextHand accepts Rebuy: wait holdMs, click, wait for next hand
3. Count rebuys in the hands-per-hour annotation; no assertion change
4. Prove 3 consecutive slow passes (--repeat-each=3)

Full spec: doit/TASK-3.30/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Deviation (build): spec rule 3 raced (Rebuy clicked for hand n+1's bust while waiting for #n+1; 3/3 fail). Fix: rebuy only when the next header is not yet visible. See fix-brief.md.

Build: rebuy on Out of chips dialog in toNextHand (race-guarded); 3x slow proof 3/3 pass, rebuys 0/1/1; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The slow 200-rapid-hands test now clicks Rebuy in the Out of chips dialog (test-only change in e2e/rapid-pace.spec.ts, 29 lines, no assertion changed, expect count 27). Rebuy is clicked only when the next hand's header is not yet visible, which fixes a race found in the build phase. Verified: judge's 3x slow run passed 3/3 (rebuys 1/1/1, ~1930 hands/hour), builder's 3/3 (0/1/1); npm test 1716 passed; CI green. Review: assumptions to check are Q-1 (editing the locked file under TASK-3.13/3.27) and the spec-rule-3 deviation. Risk: one MINOR note, the guard is undocumented in the comment; not tracked.
<!-- SECTION:FINAL_SUMMARY:END -->
