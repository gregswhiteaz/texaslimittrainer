---
id: TASK-15.6
title: Make advanceToHand's Deal next hand click opt-in
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T20:01:00Z'
updated_date: '2026-12-13T04:34:00Z'
labels:
  - follow-up
  - dream-tlh-fixes-and-prefs
milestone: m-4
dependencies:
  - TASK-15.2
references:
  - doc-292
documentation:
  - doc-301
parent_task_id: TASK-15
priority: medium
ordinal: 294000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
TASK-15.2 (REQ-104) made a wrong lone preflop fold hold the deal, so the shared e2e helper advanceToHand (e2e/support/hand-records.ts) now always clicks Deal next hand when it is shown. Journeys that assert a hand deals on by itself (e.g. the save-failed Retry ones) can therefore no longer fail if a hand is wrongly held. Judge finding J-1-01 in doit/TASK-15.2/judge/round-1.json.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given advanceToHand is called without an opt-in, When the next hand is held for Deal next hand, Then the helper fails instead of clicking through
- [x] #2 Given the save-failed hand-9 journeys and the opt-in kill specs, When they reach a wrong lone fold held for Deal next hand, Then they pass by opting in to the click
- [x] #3 Given the full npm run e2e and the two kill specs under TLH_SLOW_TESTS=1, When run, Then all pass with no assertion removed
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. advanceToHand 4th arg: number | { maxSlices, dealNext }; default throws when Deal next hand shows
2. Opt in at save-failed hand 9 and the two kill specs (unlocked, Q-1)
3. Chromium self-test e2e/advance-to-hand.spec.ts; full e2e + kill specs under e2e:slow

Full spec: doit/TASK-15.6/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build blocked-1: observed-resume locked spec needs the opt-in; unlocked under TASK-8.6/15.2 (recorded deviation).

doit: parked — change done (full e2e 900 passed, kill specs pass), but the build gate's npm test fails 5 times on unrelated CPU-heavy unit tests timing out under heavy machine load (load avg 30-40 from other apps). Resume with /doit TASK-15.6 when the machine is idle; see doit/TASK-15.6/gates/.

Resumed after machine load dropped: gate PASS (build #6). Build: advanceToHand strict by default with { dealNext: true } opt-in in 4 specs; self-test spec.

Follow-ups: none.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Made advanceToHand's Deal next hand click opt-in (test-only). By default the helper now throws when the next hand is held. { dealNext: true } is passed only by the save-failed hand-9 journey, session-kill, hand-records-kill and observed-resume:258. Added a Chromium self-test, e2e/advance-to-hand.spec.ts. Verified: judge round 1 PASS 7/7, npm run e2e 900 passed 0 failed, kill specs 2 passed, lint and typecheck clean. Branch CI had one unrelated WebKit flake (table-motion:190) that passed on re-run. Review these: Q-1 (3 locked-spec unlocks) and blocked-1 (observed-resume one-line opt-in), both auto-accepted; 6 files against 5 specced. No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
