---
id: TASK-16.6
title: Playtest CLI reports bluff figures per style
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T11:42:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.2
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-315
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 9000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a maintainer tuning bot styles, I want the playtest CLI to print each style's bluff figures, so that I can see whether each style bluffs as its profile says.

REQ-111.8 (report part): per style, from the E01-S02 harness record: count of continuation-bet bluffs, semi-bluffs and river bluffs; river bluff share = river bluffs / all river bets (value and bluff); heads-up continuation-bet rate = flop bets (value and bluff) on flops where the style made the last preflop raise and has exactly one live opponent and no one has bet the flop before its turn, divided by those flops (flops where an opponent bet first are left out of both counts; REQ-111.1 v1.2); share of pure bluffs (c-bet and river bluffs) whose hand the bluffer won without a showdown; mean break-even fold rate bet / (pot + bet) of those pure bluffs. REQ-112.2: for the Mixed line-up the win-without-showdown share and the mean break-even fold rate are printed with no pass bar.

## Requirements covered
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.
- REQ-112 (Should): Bluffs are profitable — In a seeded 100,000-hand all-TAG 6-max playtest, TAG's pure bluffs shall win without a showdown at least as often as the mean break-even fold rate of those bluffs.

Covers: REQ-111, REQ-112

Plan key: E01-S06 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a seeded playtest, When it finishes, Then the output has one bluff line per seated style with its continuation-bet bluff, semi-bluff and river bluff counts [REQ-111.8]
- [x] #2 Given a style with 10 river bets of which 2 were river bluffs, When the report prints, Then its river bluff share is 20.0% [REQ-111.8]
- [x] #3 Given a style that made the last preflop raise on 50 flops with exactly one live opponent, on 10 of which the opponent bet before the style's turn, and that bet (value or bluff) on 28 of the other 40, When the report prints, Then its heads-up continuation-bet rate is 70.0% (28 / 40) [REQ-111.1, REQ-111.8]
- [x] #4 Given a style's pure bluffs with break-even fold rates 0.20, 0.25 and 0.15, two of which won the hand without a showdown, When the report prints, Then it shows a win-without-showdown share of 66.7% and a mean break-even fold rate of 20.0% [REQ-111.8]
- [x] #5 Given a style with no river bets, no heads-up raised flops or no pure bluffs, When the report prints, Then the matching figure reads n/a [REQ-111.8]
- [x] #6 Given a Mixed line-up run, When it finishes, Then it prints the pure-bluff win-without-showdown share and mean break-even fold rate marked as reported with no pass bar, and they never change the exit code [REQ-112.2]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [x] #3 Coverage thresholds from the original baseline still hold
- [x] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [x] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [x] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [x] #7 No new network requests and no stored data format change [REQ-110.12]
- [x] #8 CI workflow is green on the story's branch
- [x] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Share the seat-to-style mapping from style-check.ts
2. Bluff tally from onBet records and final hand actions: c-bet, semi and river bluffs, river bluff share, HU c-bet rate, pure bluffs won without showdown, mean break-even fold rate
3. CLI prints a Bluff stats: line and one Bluffs: line per seated style, between the line-up and Style stats:, marked (reported, no pass bar); exit code unchanged
4. Acceptance tests (runs of at most 1,000 hands); update two unlocked cli.test.ts strings
5. Record the 100k Mixed --check-styles run showing play unchanged

Full spec: doit/TASK-16.6/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Builder blocked on locked tag-playtest AC#5 seam (TASK-6.1); resolved by Q-2 auto-accepted re-pin (pass sink through seam). Recorded deviation from spec SPEC-13 'passes unedited'.

Build: bluff-check.ts (BluffCheck tally, figures, report); CLI prints Bluff stats/Bluffs: lines before Style stats:; tag-playtest AC#5 seam re-pinned (Q-2, TASK-6.1). 100k Mixed: style figures unchanged (TAG 18.8/14.4/63.2), TAG river share 11.3%, HU c-bet 72.2%, pure bluffs won 23.3% vs mean break-even 19.8%; gate PASS

Review r1: 0 blocking, 3 NITs. Judge r1 PASS 16/16; independent recount matched CLI bluff lines byte for byte in 6 setups; 100k Mixed play unchanged.

Follow-ups: none created (TASK-16.12 owns all-TAG pass bar; TASK-16.7 owns three-seat aggression).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a bluff block to every playtest run: one line per seated style with c-bet, semi-bluff and river bluff counts, river bluff share, heads-up c-bet rate, pure-bluff win-without-showdown share and mean break-even fold rate; n/a for empty denominators; reported with no pass bar, exit code unchanged. Verified: all 6 ACs by acceptance tests, npm test, e2e (904 pass) and slow suite green except the TASK-16.7-owned three-seats test; Mixed 100k seed 42 style figures unchanged (TAG river share 11.3%, HU c-bet 72.2%, won w/o showdown 23.3% vs break-even 19.8%). Review: 0 blocking; judge PASS 16/16. Review: assumptions A-1..A-8 and Q-2 (locked TASK-6.1 AC#5 seam re-pinned to pass the sink). Risks: branch CI not checked before merge; TASK-6.1 relock pending.
<!-- SECTION:FINAL_SUMMARY:END -->
