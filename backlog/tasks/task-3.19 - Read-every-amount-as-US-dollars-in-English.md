---
id: TASK-3.19
title: Read every amount as US dollars in English
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T23:04:00Z'
updated_date: '2026-11-29T14:16:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.3
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-3
  - doc-221
parent_task_id: TASK-3
priority: medium
type: feature
ordinal: 124000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want every amount on the table shown as US dollars with thousands separators, so that I can read stacks and pots at a glance.

English text throughout the Table screen; cash amounts are US dollars with a $ sign and thousands separators (e.g. $1,240, $12,500). Sit-and-go chip amounts have no $ (E03-S06, E05).

## Requirements covered
- REQ-060 (Should): Compatibility and look — TLH Trainer shall run and install as a PWA in the latest two major versions of Chrome and Safari on macOS at window sizes of 1280 × 720 and larger, using the branded dark theme.

Covers: REQ-060

Plan key: E03-S19 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a stack of 1240 dollars and a pot of 12500 dollars, When they are shown, Then they read "$1,240" and "$12,500" [REQ-060.4]
- [x] #2 Given a bet of 999 dollars and a stack of 1000 dollars, When they are shown, Then they read "$999" and "$1,000" [REQ-060.4]
- [x] #3 Given the Table screen at every street and the bust dialog, When every visible label and accessible name is compared with the English copy list for that screen, Then each matches its English entry and none is missing or in another language [REQ-060.4]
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
1. UI-free src/table/money.ts: groupDigits (locale-independent regex), dollars, chips, amountText, amountUnit(config); countText delegates to groupDigits
2. Route every Table amount site (seats, This street, pot lines, action lines, action bar, win text, bust dialog, hint, review) through it; sit-and-go shows grouped chips with no $
3. English copy-list fixture of typed templates checked on renderToString output for seated/preflop/flop/turn/river/showdown/bust scenes
4. e2e money-format spec (Chromium/WebKit, axe, no network) for AC#1/AC#2 scenes; one TASK-2.4 locked edit (Q-1)

Full spec: doit/TASK-3.19/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Q-1: unlocked TASK-2.4 e2e/game-type-choice.spec.ts; noted on TASK-2.4 and TASK-3.7.

Build BLOCKED on TASK-3.7 locked action-bar-limits oracle (ungrouped chips); resolved Q-2 option (a): unlocked under TASK-3.7, line 57 only.

Build: src/table/money.ts (locale-free groupDigits/dollars/chips/amountUnit) routed through every Table amount site; sit-and-go Table shows grouped chips with no $; English copy-list check on 7 scenes; recorded deviation: TABLE_COPY maps id -> template array; 1678 unit + 513 e2e pass; gate PASS

Follow-ups: TASK-5.3 note (Hand Review still prints $ in sit-and-go, J-1-02; owned by its AC#4/#5); new TASK-10.19 (group thousands on Report/Statistics/Game Config). doc-221.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added src/table/money.ts and routed every Table amount through it: cash reads $1,240, sit-and-go reads grouped chips with no $ (also fixed the sit-and-go Table showing $ on stacks, pots, action lines, win text). Added English copy list fixture and test. Verified: npm test 1678 pass, full e2e 513 pass, CI green (269eed86, 69da2775); judge round 1 failed SPEC-04 (locale test could not fail), fixed, round 2 PASS 9/9. Review: assumptions A-1..A-5, autopilot Q-1 (chips grouped, reverses TASK-3.7 D-4) and Q-2 (two locked tests edited, owners TASK-2.4 and TASK-3.7). Risks: sit-and-go Hand Review still prints $ (TASK-5.3 AC#4/#5); Report/Statistics/Game Config/CLI amounts not grouped.
<!-- SECTION:FINAL_SUMMARY:END -->
