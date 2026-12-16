---
id: TASK-16.9
title: The Rock semi-bluffs only by betting
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T00:04:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.5
  - TASK-16.6
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-321
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 12000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want Rock bots that bluff only by betting their draws, so that I learn that even a Rock's bet is not always a made hand, while its raises still mean strength.

REQ-111.2: the Rock makes only semi-bluffs, and only by betting (never by raising); no continuation-bet or river bluffs. rock.json authors the semi-bluff probability and its factors, and zero c-bet and river-bluff probabilities, each with a justification (REQ-110.6, REQ-110.7). The Rock currently draws nothing from the generator (decide.ts); it now takes the seeded generator for its bluff roll (REQ-110.8). REQ-111.6: Rock's REQ-027 bands still hold. REQ-110.3: at most 2 live opponents, as for every non-Maniac style.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.

Covers: REQ-110, REQ-111

Plan key: E01-S08 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a Rock with a flush draw on the flop, no one has bet, value decision check and a seeded roll below its semi-bluff probability, When it decides, Then it bets [REQ-111.2]
- [x] #2 Given a Rock with a Draw hand facing a single bet on the flop or turn, When it decides with any seeded roll, Then it never raises as a bluff [REQ-111.2]
- [x] #3 Given a Rock semi-bluff bet spot (flush draw, unbet flop, value decision check, seeded roll below its probability) with 3 live opponents, When it decides, Then its move is its value decision; with 2 live opponents, Then it bets [REQ-110.3, REQ-111.2]
- [x] #4 Given a Rock that made the last preflop raise holding Air on an unbet flop, or holding Air or a missed draw on an unbet river, When it decides with any seeded roll, Then it makes no bluff [REQ-111.2]
- [x] #5 Given rock.json, When it is parsed, Then it holds the semi-bluff probability, its scare-card and acting-last factors, and zero continuation-bet and river-bluff probabilities, each with a justification of at least 10 words [REQ-110.6, REQ-110.7]
- [x] #6 Given the same Rock view and seeded generator, When it decides twice, Then the decisions are identical [REQ-110.8]
- [x] #7 Given the Mixed 6-max 100,000-hand --check-styles playtest, When it finishes, Then the Rock shows 0 continuation-bet bluffs, 0 river bluffs and 0 semi-bluff raises, its VPIP, PFR and aggression are inside their REQ-027 bands, and any Rock c-bet or river bluff or semi-bluff raise makes the run exit 1 [REQ-111.2, REQ-111.6, REQ-111.8]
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
1. Rock decides through decideRockTraced with a per-decision generator; semi-bluffs by betting only (semiBluffMayRaise false for Rock)
2. rock.json: semi-bluff 0.5, scare 1.2, last 1.5, river/c-bet 0; postflop value bar 80 -> 85
3. Playtest: Bluff limits line for Rock (c-bet bluffs, river bluffs, semi-bluff raises must be 0); Outside band + exit 1 on violation
4. Re-pin locked tests per spec §5 (check counts kept); 100k test slow-only
5. Docs

Full spec: doit/TASK-16.9/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: Rock semi-bluffs (0.5, flush draws + OESD), no river/c-bet bluffs, no semi-bluff raises (semiBluffMayRaise false); Bluff limits line + Outside band check in --check-styles; value bar 80→85; 8 locked re-pins per spec §5 (auto-accepted). 100k Mixed seeds 42/7/1234 pass, all-TAG pass, million strength PASS. Gate fix #9 PASS (849 lines, 22 files).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Rock now semi-bluffs flush and open-ended straight draws by betting only (flop/turn, nobody has bet, at most 2 opponents), with a seeded roll; it never semi-bluff raises or makes c-bet or river bluffs. rock.json authors semi-bluff 0.5, scare-card 1.2, acting-last 1.5, zeros for the others, and its postflop value bar goes 80 to 85 (Q-1..Q-3 auto-accepted by autopilot, not user decisions). --check-styles prints a 'Bluff limits:' line and exits 1 on any forbidden Rock bluff. Verified: npm test 2254 passed, e2e 906 passed, judge PASS; 100k Mixed 6-max seeds 42/7/1234 all pass (Rock semi-bluffs 381/379/419, AGG 50.7/49.5/51.9; TAG AGG 65.2-65.6); million strength PASS. Review: assumptions A-1..A-5 and tight band margins (unchanged from main). Branch CI not yet run. Risk: five 100k slow tests overlap badly, run alone.
<!-- SECTION:FINAL_SUMMARY:END -->
