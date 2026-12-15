---
id: TASK-5.4
title: Raise the sit-and-go limits every 10 hands on the published schedule
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-15T18:31:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-5.1
  - TASK-7.17
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-242
parent_task_id: TASK-5
priority: medium
type: feature
ordinal: 143000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the limits to rise every 10 hands on a fixed schedule, so that the pressure grows as in a real sit-and-go and the game reaches an end.

Schedule (small bet/big bet; blinds = half small bet / small bet): L1 20/40 (10/20), L2 30/60 (15/30), L3 40/80 (20/40), L4 60/120 (30/60), L5 100/200 (50/100), L6 150/300 (75/150), L7 200/400 (100/200), L8 300/600 (150/300), L9 400/800 (200/400), L10 600/1,200 (300/600). Level L covers hands 10L-9 to 10L; from hand 91 onward the limits stay at L10. Only dealt hands that completed count (a hand abandoned by closing the app is not counted, REQ-004.6). The level is part of the PlayerView (bet sizes, short-stack note via E07-S17) and is stored as the 'stake or level' of each hand record (REQ-052.2) and in the session state (E03-S11).

## Requirements covered
- REQ-008 (Should): Sit-and-go structure — In a sit-and-go, every player shall start with 1,500 chips, the limits shall rise every 10 hands following the published schedule, and the sit-and-go shall end when one player holds all chips.
- REQ-041 (Should): Approximate and short-stack labels — Where the table size is not a reference size, every hint and review entry shall carry the label "approximate"; where the user's stack in a sit-and-go is below 10 big bets, advice shall add a one-sentence short-stack note.

Covers: REQ-008, REQ-041

## Notes
Keep the schedule as data shipped with the app. Banter (E04-S07) must judge 'pot of 10 big bets or more' with the current level's big bet.

Plan key: E05-S02 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a seeded sit-and-go that lasts 100 hands, When the hands are dealt, Then hands 1-10, 11-20, 21-30, 31-40, 41-50, 51-60, 61-70, 71-80, 81-90 and 91-100 use limits 20/40, 30/60, 40/80, 60/120, 100/200, 150/300, 200/400, 300/600, 400/800 and 600/1,200 respectively with blinds of half the small bet and the small bet [REQ-008.2, REQ-008.3]
- [x] #2 Given hand 10 at level 1 has completed, When hand 11 is dealt, Then its blinds are 15 and 30 and a bet on the turn is 60 [REQ-008.3]
- [x] #3 Given a sit-and-go reaches hands 101 and 150, When they are dealt, Then both use limits 600/1,200 with blinds 300 and 600 [REQ-008.2]
- [x] #4 Given a sit-and-go hand at level 3, When its stored hand record is read, Then its stake-or-level field holds level 3 with limits 40/80 [REQ-008.2]
- [x] #5 Given a sit-and-go at level 3 where the user has 790 chips (under 10 big bets of 80), When advice is requested for the user's decision, Then it includes the short-stack note; and Given the same stack of 790 at level 2 (big bet 60), Then no short-stack note is included [REQ-041.2]
- [x] #6 Given `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7`, When it runs, Then every hand's blinds and bet sizes match the level for its hand number and zero invariant violations are reported [REQ-008.2, REQ-008.3]
- [x] #7 Given the sit-and-go playtest, When it runs, Then a test pins coverage of more than one completed sit-and-go (another seed or smaller --size), since seed 42 at 10,000 hands completes only one (TASK-1.16 Q-6)
- [x] #8 Given a sit-and-go has reached level 3, When its stored session record is read, Then the record's level is 3, read from the live level and not the hardcoded 1 (src/table/session-record.ts and src/table/hand-record.ts currently write level 1 for every sit-and-go)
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
1. Level = min(ceil(handNumber/10), 10); dealHand/nextHand/restoreSession use it for a sit-and-go
2. Hand and session records store the live level (AC#8)
3. Playtest counts hands per sit-and-go; CLI --level replay option (Q-1)
4. Re-pin TASK-1.16 games test (Q-3); acceptance tests for AC#1-8; 10k in slow group, 1k every push

Full spec: doit/TASK-5.4/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-1.16 follow-up (multi-restart sng coverage)

AC#8 added from TASK-5.1 follow-up

From TASK-5.7/5.8: e2e seeds in e2e/sit-and-go-finish.spec.ts and e2e/sit-and-go-see-results.spec.ts seed hand 30 at level-1 stakes; rising levels will change them (re-pin the replay words, keep the asserted results).

Build: sit-and-go level = min(ceil(hand/10),10) drives stakes in deal/next/restore; records store the live level (AC#8); playtest per-sng levels + CLI --level (Q-1); TASK-1.16 games test re-pinned (Q-3); TASK-5.8/5.11 e2e seeds re-pinned for levels 3/4 (Q-4); gate PASS

Follow-up: TASK-5.5 AC#6 (between-hands header shows the next level; nextHand stakes untested).

TASK-5.5 Q-1: locked header test unlocked; sit-and-go header expectation re-pinned (no assertion dropped).

TASK-5.6 Q-3: sit-and-go-levels.acceptance Resume subtitle re-pinned to Level n (no assertion dropped).

tests/table/sit-and-go-levels.acceptance.test.ts unlocked by TASK-16.1 Q-2 (autopilot): re-pin for the TAG river bluff; exact equality kept, no assertion removed or loosened.

TASK-16.5 Q-2: sit-and-go-levels replay words [13,1,2,hand] → [26,1,2,hand] (bluff factors end the S&G early with 13); assertions unchanged.

TASK-16.8 Q-2 (auto-accepted, after user-approved Q-1): unlocked a locked test owned here so TASK-16.8 can re-pin its expected values for the Maniac's new bluff rules; no assertion removed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Sit-and-go limits now rise every 10 hands on the published 10-level schedule (20/40 up to 600/1,200 from hand 91). Level is derived from the hand number. Deal, hand and session records, the header, the Resume subtitle and the playtest all follow it, and a new playtest `--level` replay option exists. Verified: npm test 1805 passed, typecheck and lint clean, slow 10,000-hand runs passed, and the judge passed 15 of 15 plus a live 2-player game (20/40 for hands 1-10, then 30/60, including after a reload and Resume). To review: Q-1 to Q-4 (CLI --level, Table: line unchanged, TASK-1.16 test and TASK-5.8/5.11 seeds re-pinned) and A-1 to A-7, especially A-3 (header shows the current level's limits) and A-4 (Session Report header still shows 20/40). Risks: scope was 17 files and 847 lines against a budget of 14 and 750. The nextHand stakes test gap is TASK-5.5 AC#6.
<!-- SECTION:FINAL_SUMMARY:END -->
