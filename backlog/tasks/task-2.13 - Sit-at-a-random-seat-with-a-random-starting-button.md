---
id: TASK-2.13
title: Sit at a random seat with a random starting button
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-01T06:37:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-2.5
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-216
parent_task_id: TASK-2
priority: medium
type: feature
ordinal: 116000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want each session to start from a randomly drawn table position, so that I practise from every position.

When a session starts, the user's seat is drawn uniformly from all seats and the starting dealer button seat is drawn uniformly from all seats, independently. Bots fill the other seats in order (E06-S06). The user is always drawn at the bottom centre of the Table (E03-S01). Game Config shows "You: seat chosen at random each session" (storyboard). Use crypto randomness in the app and a seeded generator in tests.

## Requirements covered
- REQ-010 (Should): User seat and starting dealer button — When a session starts, TLH Trainer shall seat the user at a seat chosen at random and place the dealer button at a seat chosen at random.

Covers: REQ-010

Plan key: E02-S13 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given 1,000 seeded session starts at each of 2, 6 and 10 players, When the user's seat is tabulated, Then each seat receives the user 1/n of the time within 3 percentage points [REQ-010.1]
- [x] #2 Given 1,000 seeded session starts at each of 2, 6 and 10 players, When the starting button seat is tabulated, Then each seat receives the button 1/n of the time within 3 percentage points [REQ-010.2]
- [x] #3 Given a 6-player session started with the user drawn at seat 4 and the button at seat 2, When the first hand is dealt, Then the user is drawn at the bottom centre, the button marker is at seat 2 and seats 3 and 4 post the blinds [REQ-010.1, REQ-010.2, REQ-010.3]
- [x] #4 Given a session starts, When seats are assigned, Then userSeat and button are drawn for that session and written to SessionConfig, and Game Config's 'You — Seat 5' row is replaced by the storyboard's random-seat text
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
1. Pure uniformIndex (rejection sampling) + drawSeating in session.ts: user seat and button drawn uniformly and independently; words 0,0 = today's seating
2. configWithSeating rotates the line-up so bots keep clockwise order; App.startTable draws once per new session from 2 crypto words (never on resume/rebuy/next hand)
3. Game Config You row: 'Seat chosen at random each session'
4. Seeded 1,000-start distribution tests at 2/6/10 players, exact-uniformity proof, AC#3 e2e; stubReplayWords answers 2-word requests with 0,0; 8 locked-test amendments (Q-3)

Full spec: doit/TASK-2.13/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-2.1 follow-up (doc-23).

Q-3: unlocked 8 cross-story locked files (9 locks incl. TASK-1.57 co-owner) per spec; noted on owners.

Build: random user seat + button (exact rejection sampling, 2 crypto words per new session), line-up rotation, You-row text; 1656 unit + 475 e2e pass; 8 Q-3 locked amendments; tabulation SEED=1; gate PASS

Follow-ups: TASK-2.25 (Game Config bot-row seat labels no longer match random seats; user-visible text, created by orchestrator overriding doc's below-bar call). doc-216.

Locked test(s) amended by TASK-2.25 Q-2 (bot-row labels by clockwise position); no assertion dropped.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Each new session now seats the user at a uniformly random seat with an independently random starting button, drawn once per Start game from crypto.getRandomValues using rejection sampling; the line-up is rotated so bots keep their clockwise order. Game Config You row reads 'Seat chosen at random each session'. Verified: npm test 1656 passed, full e2e 475 passed, CI + Visual green, judge PASS 11/11 (plus 200 extra seeds and a 200k chi-square). Review: Q-1 Game Config bot-row 'Seat N' labels left unchanged and no longer match stored seat numbers (invisible at the table); Q-3 eight cross-story locked tests amended (2.1, 2.2/1.57, 2.5 x2, 2.8, 2.9, 9.1). Risks: two NITs only; no follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
