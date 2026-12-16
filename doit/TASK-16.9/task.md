File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-16.9 - The-Rock-semi-bluffs-only-by-betting.md

Task TASK-16.9 - The Rock semi-bluffs only by betting
==================================================

Status: ◒ In Progress
Priority: High
Type: feature
Ordinal: 12000
Assignee: @claude
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-15 23:22 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-16 - Play against bots that bluff
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (2 direct, 8 total):
├─ TASK-16.5 - Scare cards and acting last raise bluff probabilities [completed]
│  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed]
│  │  └─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
│  │     └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]
│  ├─ TASK-16.3 - TAG makes continuation-bet bluffs on the flop with Air [completed]
│  │  ├─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
│  │  └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed] (shown above)
│  └─ TASK-16.4 - TAG semi-bluffs draws on the flop and turn [completed]
│     └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)
└─ TASK-16.6 - Playtest CLI reports bluff figures per style [completed]
   └─ TASK-16.2 - Playtest records whether each bot bet or raise was value or a bluff rule [completed]
      └─ TASK-16.1 - TAG bluffs the river with Air or a missed draw when a fold is likely enough [completed] (shown above)

Dependents (3 direct, 3 total):
├─ TASK-16 - Play against bots that bluff [To Do]
├─ TASK-16.13 - Bot decisions and playtests stay fast with bluff rules [To Do]
│  └─ TASK-16 - Play against bots that bluff [To Do] (shown above)
└─ TASK-16.15 - Advice-following river calls against bot bets break even [To Do]
   └─ TASK-16 - Play against bots that bluff [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want Rock bots that bluff only by betting their draws, so that I learn that even a Rock's bet is not always a made hand, while its raises still mean strength.

REQ-111.2: the Rock makes only semi-bluffs, and only by betting (never by raising); no continuation-bet or river bluffs. rock.json authors the semi-bluff probability and its factors, and zero c-bet and river-bluff probabilities, each with a justification (REQ-110.6, REQ-110.7). The Rock currently draws nothing from the generator (decide.ts); it now takes the seeded generator for its bluff roll (REQ-110.8). REQ-111.6: Rock's REQ-027 bands still hold. REQ-110.3: at most 2 live opponents, as for every non-Maniac style.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.

Covers: REQ-110, REQ-111

Plan key: E01-S08 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a Rock with a flush draw on the flop, no one has bet, value decision check and a seeded roll below its semi-bluff probability, When it decides, Then it bets [REQ-111.2]
- [ ] #2 Given a Rock with a Draw hand facing a single bet on the flop or turn, When it decides with any seeded roll, Then it never raises as a bluff [REQ-111.2]
- [ ] #3 Given a Rock semi-bluff bet spot (flush draw, unbet flop, value decision check, seeded roll below its probability) with 3 live opponents, When it decides, Then its move is its value decision; with 2 live opponents, Then it bets [REQ-110.3, REQ-111.2]
- [ ] #4 Given a Rock that made the last preflop raise holding Air on an unbet flop, or holding Air or a missed draw on an unbet river, When it decides with any seeded roll, Then it makes no bluff [REQ-111.2]
- [ ] #5 Given rock.json, When it is parsed, Then it holds the semi-bluff probability, its scare-card and acting-last factors, and zero continuation-bet and river-bluff probabilities, each with a justification of at least 10 words [REQ-110.6, REQ-110.7]
- [ ] #6 Given the same Rock view and seeded generator, When it decides twice, Then the decisions are identical [REQ-110.8]
- [ ] #7 Given the Mixed 6-max 100,000-hand --check-styles playtest, When it finishes, Then the Rock shows 0 continuation-bet bluffs, 0 river bluffs and 0 semi-bluff raises, its VPIP, PFR and aggression are inside their REQ-027 bands, and any Rock c-bet or river bluff or semi-bluff raise makes the run exit 1 [REQ-111.2, REQ-111.6, REQ-111.8]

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
1. Rock decides through decideRockTraced with a per-decision generator; semi-bluffs by betting only (semiBluffMayRaise false for Rock)
2. rock.json: semi-bluff 0.5, scare 1.2, last 1.5, river/c-bet 0; postflop value bar 80 -> 85
3. Playtest: Bluff limits line for Rock (c-bet bluffs, river bluffs, semi-bluff raises must be 0); Outside band + exit 1 on violation
4. Re-pin locked tests per spec §5 (check counts kept); 100k test slow-only
5. Docs

Full spec: doit/TASK-16.9/spec.md

Implementation Notes:
--------------------------------------------------
Build: Rock semi-bluffs (0.5, flush draws + OESD), no river/c-bet bluffs, no semi-bluff raises (semiBluffMayRaise false); Bluff limits line + Outside band check in --check-styles; value bar 80→85; 8 locked re-pins per spec §5 (auto-accepted). 100k Mixed seeds 42/7/1234 pass, all-TAG pass, million strength PASS. Gate fix #9 PASS (849 lines, 22 files).

