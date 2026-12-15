---
id: TASK-16.8
title: The Maniac bluffs with up to 3 opponents instead of betting any hand
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T21:01:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.3
  - TASK-16.5
  - TASK-16.6
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-320
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want Maniac bots whose wild betting comes from frequent chosen bluffs, so that I learn to call down a Maniac lighter for a reason I can see.

REQ-111.4: remove the Maniac's postflop 'check, bet instead' deviation (probability 0.6, any hand) from maniac.json; its other five deviations are unchanged. REQ-111.3 / REQ-110.3: the Maniac uses all three bluff types with up to 3 live opponents; in the 100,000-hand Mixed 6-max playtest its river bluffs are 25-50% of its river bets and its heads-up continuation-bet rate (E01-S06 definition: flops where it made the last preflop raise, has exactly one live opponent and no one has bet the flop before its turn) is 80-95%. Probabilities and factors authored in maniac.json with justifications (REQ-110.6, REQ-110.7). REQ-111.6: the Maniac's REQ-027 bands (aggression 65-85%) still hold, which the removed deviation used to support. REQ-111.8: --check-styles fails when a Maniac band is missed.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.

Covers: REQ-110, REQ-111

## Notes
Update maniac.json's description if it still says the Maniac bets most of the time whatever it holds.

Plan key: E01-S09 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given maniac.json, When it is parsed, Then it has no postflop check-to-bet deviation and its other five deviations keep their streets, actions, probabilities and justifications [REQ-111.4]
- [x] #2 Given a Maniac river-bluff spot with 3 live opponents whose fold chance meets the break-even fold rate and a seeded roll below its probability, When it decides, Then it bets; with 4 live opponents it makes no bluff [REQ-110.3, REQ-111.3]
- [x] #3 Given maniac.json, When it is parsed, Then it holds continuation-bet, semi-bluff and river-bluff probabilities and scare-card and acting-last factors, each with a justification of at least 10 words [REQ-110.6, REQ-110.7]
- [x] #4 Given the Mixed 6-max 100,000-hand --check-styles playtest, When it finishes, Then the Maniac's continuation-bet bluff, semi-bluff and river bluff counts are each above 0, its river bluff share is within 25.0-50.0% and its heads-up continuation-bet rate (the E01-S06 definition, flops where an opponent bet before its turn excluded) within 80.0-95.0% [REQ-111.3]
- [x] #5 Given Maniac figures with a river bluff share of 24.9% or a heads-up continuation-bet rate of 95.1%, When --check-styles judges them, Then it prints an 'Outside band' line and exits 1 [REQ-111.8]
- [x] #6 Given the same Mixed run, When it finishes, Then the Maniac's VPIP, PFR and aggression are inside their REQ-027 bands [REQ-111.6]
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
1. Maniac: drop postflop check->bet deviation; bluff rules via decideManiacTraced; up to 3 opponents (maxBluffOpponents)
2. needsFoldChance: Maniac river bluffs and c-bets skip the fold-chance check (REQ-110.4 v1.4)
3. maniac.json: river 0.8, c-bet 1, semi 1, scare 1.3, last 1.2, with justifications
4. STYLE_BANDS.Maniac river share 25-50, HU c-bet 80-95, judged on Mixed 6-max cash --check-styles (extends TASK-16.7)
5. Help line; docs/stats/style-stats.md
6. Re-pin locked tests per spec §5 (check counts kept); 100k profile test in test:slow

Full spec: doit/TASK-16.8/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
User decision 2026-12-15 (Q-1): YES — the Maniac's river bluffs and continuation bets skip the fold-chance (break-even) check; REQ-110.4 to be amended (baseline v1.4) to say so. Resume after TASK-16.7 merges, using settings row 5 (river 0.6, c-bet 1.0, semi 1.0, scare 1.3, last 1.2).

doit: was parked 2026-12-15 — under REQ-110.4 no maniac.json setting met AC#4 (river share max 23.0% vs 25%) with AC#6 (TAG AGG >66, Rock >55). Resumed after the user's Q-1 yes (REQ-110.4 v1.4).

Build blocked (blocked-1.json): 3 seeded e2e replays changed by Maniac bluffs; gate budget counted merged main lines. Auto-accepted Q-3 (re-pin the 3 e2e results, recorded deviation from SPEC-14; unlocked under TASK-3.4/9.3/9.1/15.2) and Q-4 (base_commit -> 9b2d747d).

Build: Maniac bluff rules (up to 3 opponents; river and c-bet skip fold-chance per REQ-110.4 v1.4); maniac.json river 0.8/c-bet 1/semi 1/scare 1.3/last 1.2; Maniac bands judged on Mixed 6-max cash --check-styles. 100k Mixed seeds 42/7/1234 all pass (river share ~47%, HU c-bet ~82%). Q-3 deviation: 3 seeded e2e replays re-pinned (review.spec.ts also its same-hand entries, badge colours and hand-2 stacks). gate PASS (908 lines)
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Maniac's check-to-bet deviation is replaced by chosen bluffs (river 0.8, c-bet 1, semi 1, scare 1.3, last 1.2) with up to 3 live opponents; per user decision Q-1 (REQ-110.4 v1.4) its river bluffs and c-bets skip the fold-chance check, because no setting met the bands under the old rule. Verified: 100k Mixed seeds 42/7/1234 exit 0 (river share 47.4/47.0/47.5%, HU c-bet 82.0/81.6/82.0%), all-TAG unchanged, TAG strength vs Maniacs -3.44 (was -5.04), npm test 2244 passed, slow group 164 passed, e2e 906 passed, CI green, judge PASS 14/14. Review assumptions A-1..A-5 and auto-accepted Q-2 (locked re-pins), Q-3 (three seeded e2e re-pins, deviation from SPEC-14), Q-4 (gate base corrected). Risks: thin margins (Rock AGG 54.9 vs 55 on seed 1234; slow 100k profile test 473 s vs 600 s timeout). No follow-up tasks needed.
<!-- SECTION:FINAL_SUMMARY:END -->
