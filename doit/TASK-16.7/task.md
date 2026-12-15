File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.7 - TAG-meets-its-bluff-profile-and-keeps-its-bands-and-strength.md

Task TASK-16.7 - TAG meets its bluff profile and keeps its bands and strength
==================================================

Status: ◒ In Progress
Priority: High
Type: feature
Ordinal: 10000
Assignee: @claude
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-15 16:13 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (3 direct, 8 total):
├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed]
│  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
│  │  └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
│  │     └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
│  └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)
├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [completed]
│  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
│  ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed] (shown above)
│  └─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [completed]
│     └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
└─ TASK-16.6 - Playtest CLI reports bluff figures per style [completed]
   └─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [completed]
      └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)

Dependents (4 direct, 4 total):
├─ TASK-16 - Play against bots that bluff [To Do]
├─ TASK-16.12 - TAG pure bluffs pay for themselves [To Do]
│  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do]
│  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
└─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do]
   └─ TASK-16 - Play against bots that bluff [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want TAG bots whose bluffing stays balanced while they keep their tight-aggressive style, so that TAG remains the strong, honest benchmark I learn from.

REQ-111.1: TAG uses all three bluff types; in a 100,000-hand all-TAG 6-max playtest its river bluffs are 8-20% of its river bets and its heads-up continuation-bet rate (value and bluff, over flops where it made the last preflop raise, has exactly one live opponent and no one has bet the flop before its turn; the E01-S06 definition) is 60-80%. Tune tag.json probabilities and factors (each with an updated justification). REQ-111.8: --check-styles exits with failure when a REQ-111 band is missed. REQ-111.6: every REQ-027 band (VPIP, PFR, aggression) still holds in the Mixed 6-max 100,000-hand playtest. REQ-111.7: TAG strength still holds (REQ-030.1, REQ-030.3 via the shards --strength run). 100,000-hand runs are opt-in (playtest CLI / test:slow).

## Requirements covered
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.

Covers: REQ-111

## Notes
The c-bet band counts value c-bets too, so the c-bet probability is tuned against TAG's value betting frequency.

Plan key: E01-S07 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given `npm run playtest -- --hands 100000 --size 6 --check-styles` (all TAG), When it finishes, Then TAG's river bluff share is within 8.0-20.0%, its heads-up continuation-bet rate (flops where it made the last preflop raise, had exactly one live opponent and no one bet before its turn) is within 60.0-80.0%, both are printed with their bands, and it exits 0 [REQ-111.1]
- [ ] #2 Given the same all-TAG run, When its bluff counts print, Then TAG's continuation-bet bluff, semi-bluff and river bluff counts are each above 0 [REQ-111.1]
- [ ] #3 Given TAG bluff figures with a river bluff share of 7.9% or a heads-up continuation-bet rate of 80.1%, When --check-styles judges them, Then it prints an 'Outside band' line for that figure and exits 1 [REQ-111.8]
- [ ] #4 Given `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles`, When it finishes, Then every style's VPIP, PFR and aggression is inside its REQ-027 band [REQ-111.6]
- [ ] #5 Given the shards --strength run, When it finishes, Then the REQ-030.1 and REQ-030.3 checks pass [REQ-111.7]
- [ ] #6 Given the all-TAG playtests at 6-max, 3 and 4 seats (tests/advice/postflop-folding.acceptance.test.ts, tests/bots/tag-short-handed-playtest.acceptance.test.ts in the opt-in slow group), When TAG bluffs per its profile, Then all-TAG WTSD is back within the healthy 6-max ceiling of 42 and both slow tests pass unedited
- [ ] #7 Given tests/playtest/check-styles-three-seats.acceptance.test.ts (opt-in slow group), When TAG bluffs per its profile, Then the 3-seat all-TAG run passes --check-styles with TAG aggression inside its REQ-027 band 45-66 (user-approved re-pin of the former > 65 check, Q-1)

Definition of Done:
--------------------------------------------------
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #7 No new network requests and no stored data format change [REQ-110.12]
- [ ] #8 CI workflow is green on the story's branch
- [ ] #9 Story documentation is written and published to Backlog.md

Implementation Plan:
--------------------------------------------------
1. Optional riverBluffShare / headsUpCbetRate bands on StyleBands; TAG's bands judged on all-TAG 6-max cash --check-styles runs
2. Judged figures print their band; out-of-band figures print 'Outside band' lines and fail the style check (exit 1); help line updated
3. tag.json values unchanged; river-bluff and c-bet justifications name the bands they keep
4. Re-pin check-styles-three-seats to TAG's REQ-027 band 45-66 (user-approved Q-1, TASK-7.46)
5. New 100k all-TAG profile test in test:slow; docs sentence fixed (62.0%)

Full spec: doit/TASK-16.7/spec.md

Implementation Notes:
--------------------------------------------------
AC added from TASK-17.1 Q-4: after REQ-113 bluff-share narrowing (TASK-17.1) bots credit bettors with bluffs before bots bluff, so all-TAG WTSD rose to 46.9 (6-max), 49.0 (3 seats), 48.5 (4 seats); these slow tests stay red until this story.

AC added from TASK-17.1 Q-7: the balanced-bluff-share narrowing lowered 3-seat TAG aggression to 62.1; the test's >65 check was not loosened (edit denied as weakening), so it stays red in the slow group until this story.

From TASK-16.3 spec: 3-seat TAG aggression (check-styles-three-seats) falls 62.8 -> 61.9 with c-bets (needs > 65); short-handed WTSD 42.10 (3 seats) / 42.02 (4 seats), limit 42; Mixed TAG aggression 61.7 vs ceiling 66.

From TASK-16.4 spec: with semi-bluffs (p 0.3) short-handed WTSD passes (41.7/41.5); check-styles-three-seats 3-seat TAG aggression 62.1 still needs > 65; Mixed TAG aggression 62.8 vs ceiling 66.

doit: parked — AC#7 cannot be met by tuning (3-seat all-TAG aggression 62.0-62.6 for every bluff setting; cause is TAG calling more after REQ-113, not bluffing). The recommended fix loosens the locked check-styles-three-seats '> 65' assertion (TASK-7.46) and amends AC#7, which needs the user's decision. Current tag.json already meets AC#1, #2, #4, #6. See doit/TASK-16.7/spec.md (Q-1, Q-2) and qa.md.

Build: TAG river-bluff share (8-20%) and HU c-bet (60-80%) bands judged on all-TAG 6-max --check-styles; Outside band lines + exit 1; tag.json values unchanged; user-approved re-pin of check-styles-three-seats (>=45, <=66). 100k all-TAG: river share 11.0%, HU c-bet 74.3%, Style check passed; Mixed passed. SPEC-03 test timeout 60s->240s (no assertion change). gate PASS

