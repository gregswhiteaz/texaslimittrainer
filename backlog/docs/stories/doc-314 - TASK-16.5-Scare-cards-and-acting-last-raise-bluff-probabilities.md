---
id: doc-314
title: 'TASK-16.5: Scare cards and acting last raise bluff probabilities'
type: other
created_date: '2026-12-15T10:11:00Z'
updated_date: '2026-12-15T10:11:00Z'
---
# TASK-16.5: Scare cards and acting last raise bluff probabilities

Status: Done · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-110 (REQ-110.6, REQ-110.7; REQ-111.1/.6 measured only) · Branch: doit/TASK-16.5

## What was asked
TAG's three bluff rules (river bluff, continuation bet, semi-bluff) each rolled against a flat probability, so TAG bluffed as often where a bluff is least believable as where it is most believable. This story adds two factors from REQ-110.7. A scare card on the turn or river multiplies the rule's probability. Acting last on the street does the same. Each factor is authored in `tag.json` with a justification and is at least 1. When both apply they multiply, and the result is capped at 1. Other styles have no factors and are unchanged. Spec: doit/TASK-16.5/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (auto-accepted) | TAG factor values: scare-card 1.5, acting-last 1.3 | yes | Prototype at 1.5/1.3: Mixed TAG aggression 63.2 (ceiling 66), HU c-bet 74.9% (band 60-80), river-bluff share 10.9% (band 8-20), user seat 1.58 BB/100 | Edit `multiplier` in `src/bots/styles/tag.json` |
| Q-2 (auto-accepted) | Re-pin locked `tests/table/sit-and-go-levels.acceptance.test.ts` (owner TASK-5.4): replay words `[13,1,2,hand]` to `[26,1,2,hand]` so the Sit & Go still deals all 100 hands. No assertion removed or loosened. | yes | With the factors TAG bluffs more, and with words 13 the 10-player sit-and-go ended before hand 79 | Revert the one-line change (the test then fails again) |
| A-1 | Suit clause: the new card is a scare card when its suit has at least 3 cards on the board (a 4th flush card counts) | yes | A fourth flush card makes the flush more likely | Use exactly three |
| A-2 | Rank clause: the new card's rank is new to the board and a five-rank window holding it has at least 4 distinct board ranks (ace low and high). A pairing card is never a rank-clause scare card. | yes | Glossary wording | Count pairing cards |
| A-3 | Ace/king clause: A or K strictly higher than every earlier board card (K under an ace is not) | yes | AC#2 | — |
| A-4 | Acting last: no opponent who has not folded and is not all-in sits after the bot in postflop order (clockwise from the seat after the button). Uses `view.players`, `view.button`, `view.seat` only. | yes | REQ-110.7, REQ-110.9 | Count all-in players |
| A-5 | `min(1, p x scare x last)` on the rule's single roll; a 3-card flop board is never a scare card, so the c-bet gets only the acting-last factor | yes | REQ-110.7, REQ-110.8 | Round the product |
| A-6 | A style without `bluffFactors` parses to an empty map, so every factor is 1 (Maniac, Rock, Calling station unchanged) | yes | Same pattern as `bluffs` | Require the list |
| A-7 | `BluffTrace` and `BetRecord` do not record which factors fired | yes | Keeps exact-shape pins untouched | Add a `factors` field to the trace |
| A-8 | Multiplier validation: finite number >= 1, no upper bound (the cap bounds the result) | yes | REQ-110.7 | Add an upper bound |
| A-9 | Without `options.random` TAG never bluffs, so factors never apply | yes | As TASK-16.1 A-6 | — |

## Clarifications and decisions
- Q-1, Q-2: see the table (both auto-accepted recommended options under autopilot; state.json counts 0 questions).
- D-1: the style file gets an optional top-level `bluffFactors` list, parsed like `bluffs`. One factor per style applies to all three rules. A separate key leaves every locked `bluffs` pin untouched.
- D-2: values 1.5 and 1.3, chosen from a prototype grid (1.3/1.3, 1.5/1.2, 1.5/1.5, 1.2/1.5, 2.0/1.5 were also run; 1.5/1.5 left only 1.8 points under the 80% HU c-bet ceiling).
- D-3: the re-pinned c-bet and semi-bluff oracles roll against a new independent `expectedBluffProbability`, which never imports `src/bots/bluff.ts`. This avoids oracles that call the code under test.
- D-4: the only locked-test re-pin is the sit-and-go words (Q-2).

## What was built
- `src/bots/style.ts` — `BLUFF_FACTORS`, `BluffFactor`, `BluffFactorSpec`, `BotStyleData.bluffFactors` (frozen map). The parser reports an unknown or duplicate factor, a non-list value, a multiplier that is not a finite number >= 1, and a justification under 10 words, all in one `StyleValidationError`.
- `src/bots/bluff.ts` — `isScareCard(board)`, `actsLast(view)`, `bluffProbability(view, p, style)`. The river-bluff, c-bet and semi-bluff rolls now use `bluffProbability(view, rule.probability, style)`. Card encoding is decoded inline because bot code may not import `src/engine/cards`.
- `src/bots/styles/tag.json` — `scare-card` 1.5 and `acting-last` 1.3 with justifications. `src/bots/tag.ts` — doc comment only.
- Tests: new `tests/bots/bluff-factors.acceptance.test.ts` (SPEC-01..12), `tests/bots/bluff-factors.test.ts` (`actsLast` against the oracle), a `bluffFactors` case in `tests/bots/style.test.ts`, new `tests/support/bluff-factor-oracle.ts`, and small edits to `cbet-oracle.ts` and `semi-bluff-oracle.ts`.
- No new dependencies, no UI, engine, advice, CI or package changes.

Scare card: the last board card is a scare card if (1) its suit has at least 3 cards on the board, or (2) it is an A or K above every earlier card, or (3) it is a new rank and four board ranks fall in one five-rank window. Examples: `5c 7d 8h`+`9s` yes; `Ac 8d 3h`+`Kh` no; `5c 7d 8h`+`8s` no. Worked probability: river p 0.3 with scare 1.5 and last 2.0 gives 0.9.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..06 | Scare-card factor and board classification (turn/river, flop never) | Acceptance test, 400 seeds per case, including seeds that land in the factored band | Pass | bluff-factors.acceptance.test.ts |
| SPEC-07..10 | Acting-last factor on c-bet, semi-bluff bet and raise, live vs folded later players | Acceptance test against real engine fixtures | Pass | same |
| SPEC-11 | Both factors multiply, cap at 1 | Acceptance test | Pass | same |
| SPEC-12, 13 | tag.json holds the factors; parser rejects bad copies | Acceptance and unit tests | Pass | style.test.ts |
| SPEC-14 | Re-pins hold, suite green | `npm run lint && npm run typecheck && npm test` | Pass: 549 files, 2176 tests passed (69 skipped) | judge round 1 |
| SPEC-15 | Playtest figures recorded, slow checks opt-in | Playtests below | Pass | build-log.md |
| SPEC-16 | `actsLast` agrees with the oracle; all-in and folded do not count | Unit test | Pass | bluff-factors.test.ts |

- E2E: `npm run e2e` 904 passed, 48 skipped, 0 failed.
- Mixed 6-max `--check-styles`, seed 42, 100,000 hands: passed, 0 invariant violations. TAG VPIP/PFR/aggression 18.8/14.4/62.8 before and 18.8/14.4/63.2 after (band 45-66). Station aggression 16.9 to 16.6, Maniac 81.4 to 81.2, Rock 49.3 to 49.1. User seat 1.61 to 1.58 BB/100.
- All-TAG 6-max, seed 42, 20,000 hands: HU c-bet 74.9% (4,908/6,551), river-bluff share 10.9% (435/3,976), 2,000 c-bet bluffs, semi-bluffs flop bet/raise 193/69, turn 404/88.
- Judge replay of the same 20,000 hands: 3,189 bluffs, every roll below the factored probability, 553 in the factored band [p, q), 2,037 semi-bluff spots replayed exactly with 0 mismatches.
- Slow suite (opt-in `TLH_SLOW_TESTS=1 npm run test:slow`): 134 tests, 133 passed, 1 failed. The failure is the expected `check-styles-three-seats` (TASK-16.7): 3-seat TAG aggression 62.1 before, 62.0 now, needs > 65.
- Gates: build gate runs 1 and 2 failed only on load timeouts (bot-banter beforeAll, check-styles mixedSpots, million-strength) because the author's background `test:slow` overlapped `npm test`; run 3 passed. Changed lines 720 against a budget of 820.
- Judge round 1: PASS, 16/16 SPEC items, test integrity clean (only removed lines are the two oracle roll lines and the sit-and-go words 13 to 26). Its one LOW finding (J-1-01, story doc not yet published) is resolved by this document.

## Review
Review round 1 was clean. The code reviewer returned no findings. The security review was skipped because the change is pure bot logic, style data and tests.

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
- `npx vitest run tests/bots/bluff-factors.acceptance.test.ts tests/bots/bluff-factors.test.ts tests/bots/style.test.ts`
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- Tune: edit `multiplier` in `src/bots/styles/tag.json` and rerun the playtest.

## Run metrics
Questions asked 0 (2 auto-accepted) · assumptions logged 9 · review rounds 1 · judge rounds 1 · gate runs 3 (2 failed on load timeouts) · escalations 0 · changed lines 720 (11 files).

## Known limitations and follow-ups
- [trainer] Bluff traces and bet records do not record which factors fired (A-7). TASK-16.10 (playtest audit of recorded bluffs) may need a `factors` field to check the factored probability; owner TASK-16.10.
- [trainer] `check-styles-three-seats` (opt-in slow test) still fails, at 3-seat TAG aggression 62.0 against a need of more than 65. This was failing before this story; owner TASK-16.7.
- Factors exist only for TAG. Maniac, Rock and Calling station get theirs in TASK-16.8, 16.9 and 16.14.

## Lessons for the factory (proposals — not applied)
- Gate runs 1 and 2 failed because the builder's background `test:slow` ran at the same time as the gate's `npm test`, which caused timeouts. Proposal: the builder prompt should say never to run slow or e2e suites while a gate is pending or in flight.
