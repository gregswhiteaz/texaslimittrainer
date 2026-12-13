---
id: TASK-13.3
title: Stop dealing when the last hand could not be saved
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-13T02:01:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.9
  - TASK-3.10
  - TASK-10.1
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-254
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 101000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to be told when the last hand could not be saved before any new hand is dealt, so that I never keep playing while my history is silently lost.

Applies to the hand-record write (E03-S09) and the session-state write after each hand (E03-S11). If either write fails (e.g. QuotaExceededError, transaction abort), no new hand is dealt and a dialog states that the last hand could not be saved, offering Retry and Leave table. Retry repeats the failed write(s); on success the next hand is dealt as usual, on failure the message stays. Leave table ends the session as Leave table does elsewhere (REQ-004.5, E10-S01). Tests use a test build whose storage adapter can be made to fail.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.

Covers: REQ-053

## Notes
Report writes on Leave table may also fail; if so, show the same message rather than a report with missing data.

Plan key: E13-S03 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a test build where the write of hand 9's record fails with a quota error, When hand 9 ends, Then hand 10 is not dealt and a message states that the last hand could not be saved, with Retry and Leave table [REQ-053.2]
- [x] #2 Given a test build where the session-state write after hand 9 fails, When hand 9 ends, Then hand 10 is not dealt and the same message with Retry and Leave table is shown [REQ-053.2]
- [x] #3 Given the message is shown and storage writes succeed again, When the user chooses Retry, Then hand 9's record and the session state are stored and hand 10 is dealt [REQ-053.2]
- [x] #4 Given the message is shown and storage still fails, When the user chooses Retry, Then no hand is dealt and the message with Retry and Leave table is shown again [REQ-053.2]
- [x] #5 Given the message is shown, When the user chooses Leave table, Then the session ends, no further hand is dealt and the Leave table flow runs [REQ-053.2]
- [x] #6 Given the message is shown for 60 seconds with no user input, When the table is observed, Then no hand has been dealt and no bot has acted [REQ-053.2]
- [x] #7 Given a hand whose record write failed because a decision grade failed (TASK-9.10), When the user chooses Retry, Then the grades are requested again before the hand record is written, and on success the review panel opens and dealing resumes
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #3 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #4 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #5 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #6 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #7 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #8 No new network requests beyond the app's own files [REQ-058.1]
- [x] #9 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #10 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #11 Story documentation is written and published to Backlog.md
- [x] #12 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Save state in useTableSession: a failed hand write shows the modal 'Last hand not saved' dialog (Retry / Leave table); no deal until saved
2. Retry re-writes the same record (failed grades re-requested only); on success normal next-hand flow
3. Bust and sit-and-go end wait for the save; Leave table makes no extra attempt (Q-4)
4. Playwright-only write-fault injection; acceptance + e2e; locked re-pins (Q-5); layout 1280x720 wide fonts

Full spec: doit/TASK-13.3/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-9.10 follow-up (doc-157)

Build: failed hand write shows modal 'Last hand not saved' (Retry / Leave table), no deal until saved; retry re-requests only failed grades; bust and sit-and-go end wait for the save; 4 locked re-pins (Q-5) + unlocked play-money.test.ts dialog list; full e2e 659 passed; gate PASS

Follow-ups: TASK-13.14 (Retry hardening: single write, ConstraintError-as-saved, WebKit focus), TASK-13.15 (failed report write on Leave table, Q-3).

TASK-15.6 (autopilot): e2e/save-failed.spec.ts unlocked to add the advanceToHand { dealNext: true } opt-in; no assertion changed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
A failed hand write now shows a modal 'Last hand not saved' dialog (Retry / Leave table) and nothing is dealt until it is resolved. Retry repeats the same write (re-requesting only failed grades); success stores the hand once and the next hand follows after 1.5 s; failure keeps the dialog. Bust shows the save dialog before Out of chips; the sit-and-go final hand reports only after a successful Retry. Verified: 1875 unit tests, full e2e 659 passed (Chromium + WebKit), judge round 1 PASS 13/13 with real-clock fault-injected runs. Review assumptions: Q-4 (Leave table makes no extra save attempt; report covers stored hands only, flagged), Q-5 (four locked-test re-pins plus tests/ui/play-money.test.ts), A-1 to A-6. Follow-ups: TASK-13.14 (Retry double-activation guard, WebKit focus after failed Retry), TASK-13.15 (report write failure on Leave table).
<!-- SECTION:FINAL_SUMMARY:END -->
