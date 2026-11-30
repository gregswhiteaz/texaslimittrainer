---
id: TASK-8.4
title: See approximate and short-stack labels on the hint card
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-30T16:52:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-8.1
  - TASK-7.16
  - TASK-7.17
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-246
parent_task_id: TASK-8
priority: medium
type: feature
ordinal: 147000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the hint card to tell me when its advice is approximate or affected by a short stack, so that I know how far to trust the hint at unusual table sizes and stack depths.

The advice result carries an optional approximate label (E07-S16: table sizes 3, 4, 5, 7 -> 'approximate (based on 6-max)', 8 -> 'approximate (based on full ring)') and an optional short-stack note (E07-S17: sit-and-go with the user's stack under 10 big bets of the current level), both as fields separate from the explanation. The hint card shows each when present. Sit-and-go tables arrive with E05; this story can be tested with a sit-and-go table-state fixture.

## Requirements covered
- REQ-041 (Should): Approximate and short-stack labels — Where the table size is not a reference size, every hint and review entry shall carry the label "approximate"; where the user's stack in a sit-and-go is below 10 big bets, advice shall add a one-sentence short-stack note.

Covers: REQ-041

Plan key: E08-S03 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a decision at a table of 3, 4, 5 or 7 players, When the user opens Hint, Then the card shows "approximate (based on 6-max)" [REQ-041.1]
- [x] #2 Given a decision at a table of 8 players, When the user opens Hint, Then the card shows "approximate (based on full ring)" [REQ-041.1]
- [x] #3 Given a decision at a table of 2, 6, 9 or 10 players, When the user opens Hint, Then the card shows no approximate label [REQ-041.1]
- [x] #4 Given a sit-and-go decision with the user's stack at 9 big bets of the current level, When the user opens Hint, Then the card shows exactly one short-stack sentence apart from the explanation; and at 10 big bets no short-stack sentence is shown [REQ-041.2]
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
1. HintCardView gains optional approximateLabel and shortStackNote from the recommendation
2. HintCard renders the label under Recommended (muted 13px) and the note as its own paragraph after the explanation (Q-1)
3. Acceptance tests at sizes 2-10 + sit-and-go short stack; e2e harness scenes (6/7/8-seat, short stack), axe, overflow with wide fonts

Full spec: doit/TASK-8.4/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Deviations (build): SPEC-07 layout check at 1280x720 only (REQ-060; the existing table layout collapses at 390 px); sitAndGoUserAt fixture gains gameType sit-and-go. See qa.md.

Build: hint card shows the approximate label under Recommended and the short-stack note as its own paragraph (Q-1 a); deterministic e2e scenes; SPEC-07 at 1280x720 (D-build-1); gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Hint card now shows the engine's approximate label (3/4/5/7 players: 6-max; 8: full ring; none at 2/6/9/10) directly under Recommended, and the short-stack sentence (sit-and-go under 10 big bets) as its own paragraph after the explanation. The card copies both from the recommendation (optional fields). Verified: npm test 1827 passed; 24 real-app runs in Chromium and WebKit pass; judge PASS 9/9; one review round, nothing blocking. Review: Q-1(a) layout, A-1 (label follows dealt-in seat count) to A-5. Deviations: SPEC-07 runs at 1280x720 only (table layout already collapses at 390 px; REQ-060 starts at 1280x720); sit-and-go fixture gets gameType. Risks: no test pins line order (MINOR); phone-width layout collapse is a known limitation; TASK-9.9 owns labels in review entries.
<!-- SECTION:FINAL_SUMMARY:END -->
