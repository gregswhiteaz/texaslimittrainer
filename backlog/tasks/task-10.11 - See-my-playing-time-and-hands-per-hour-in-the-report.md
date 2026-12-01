---
id: TASK-10.11
title: See my playing time and hands per hour in the report
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-01T21:50:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-10.1
  - TASK-4.9
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-269
parent_task_id: TASK-10
priority: low
type: feature
ordinal: 149000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to see the session's total playing time with its hands-per-hour pace, so that I can see how much practice I got through (G-5).

The report shows the session's total playing time and hands per hour = hands completed / playing hours, rounded to a whole number. Playing time is the elapsed playing time that E04-S09 stores with the session state (time at the table only, excluding paused time, REQ-072.1); this story reads that stored value when the session ends and saves it with the report; it does not measure or store elapsed time itself.

## Requirements covered
- REQ-072 (Could): Session clock and pace — The Table header shall show the session's elapsed playing time and its hands-per-hour pace.

Covers: REQ-072

## Notes
One elapsed-time source for header and report: E04-S09.

Plan key: E10-S10 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a session of 300 hands played over 1 h 30 min at the table with a 20 min pause in between, When its report is shown, Then it shows playing time 1 h 30 min and 200 hands per hour [REQ-072.3]
- [x] #2 Given a session paused by closing the app after 45 min at the table and resumed for 15 min more, When its report is shown, Then it shows playing time 1 h 0 min [REQ-072.3]
- [x] #3 Given a stored report, When it is reopened later, Then playing time and hands per hour equal the values shown when the session ended [REQ-072.3]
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
1. sessionReport() copies optional playingMs from the session record (all end paths share it); parse/validate it, no DB bump
2. Report screen: new 'Time and pace' row after 'Volume and errors' — Playing time (h/min) and Hands per hour (omitted under 10 hands or 0 ms); no row for older reports
3. Unit, storage (all three end paths), UI and e2e tests incl. 1280x720 wide-font fit
4. Docs: reports.md and sessions.md

Full spec: doit/TASK-10.11/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: Session Report copies optional playingMs on all end paths; report screen 'Time and pace' row (Playing time, Hands per hour; pace omitted under 10 hands / 0 ms; no row for older reports). No locked-test edits. Gate PASS (11 files, 669 lines; first gate run collided with builder's Playwright run).

Step 6a: D-3 key-order test strengthening added as AC to TASK-13.15. Other items below the value bar.

Locked test e2e/report-time.spec.ts:168 re-pinned under TASK-10.19 Q-1 (pace grouped 1,000).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Report now shows a 'Time and pace' row (Playing time, Hands per hour) copied from the session record's playingMs at session end; pace derived on display, omitted under 10 hands or 0 ms; optional persisted playingMs, no DB bump, no timer added. Verified: judge r1 PASS 13/13, npm test 1954 pass, e2e 759 pass (Chromium+WebKit), end to end incl. Settings 40 min and hidden 50 min excluded, reopened report identical. Review and security clean (2 test NITs). Assumptions A-1..A-6 and auto-accepted Q-1..Q-3 to review (persisted format, short-session pace, labels). Follow-up: strengthen D-3 key-order test.
<!-- SECTION:FINAL_SUMMARY:END -->
