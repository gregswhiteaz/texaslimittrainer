---
id: doc-310
title: >-
  TASK-16.2: Playtest records whether each bot bet or raise was value or a bluff
  rule
type: other
created_date: '2026-12-15T01:30:00Z'
updated_date: '2026-12-15T01:30:00Z'
---
# TASK-16.2: Playtest records whether each bot bet or raise was value or a bluff rule

Status: Done · Completed: 2026-12-14 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-5 · Requirements: REQ-110 (REQ-110.11) · Branch: doit/TASK-16.2

## What was asked
As a maintainer tuning bot styles, record in the playtest harness which rule made each bot bet or raise ('value', 'continuation-bet bluff', 'semi-bluff' or 'river bluff') with the inputs that rule used, so bluff counts, shares and audits can be measured. The record must stay in the harness: nothing reaches the advice engine, PlayerView, the worker messages, CompletedHand or the stored hand record (v1.1.0 shape). Spec: doit/TASK-16.2/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Records cover every seat played by the harness's bot policies (line-up runs: bot seats, not seat 1; default all-TAG run: every seat, style 'TAG'). userPolicy seats and custom makePolicy that ignores the sink are not recorded. | yes | Mirrors style-check seat counting | Record user seat too |
| A-2 | 'value' = every bot bet/raise not made by a bluff rule, including TAG preflop mixed alternatives and Maniac random raises. | yes | Only the three bluff rules turn a value decision into a bluff | Add a 'mixed' reason |
| A-3 | `betsOnStreet` = bets/raises already made on the street before this action, big blind counting as 1 preflop. River bluff = 0. | yes | Same counting as `cappedStreets` | Exclude the big blind |
| A-4 | `liveOpponents` = other non-folded seats, all-in included. | yes | Same count the river-bluff rule uses | Exclude all-in seats |
| A-5 | `handClass` = `classifyCombo(hole, board)` postflop, `null` preflop. | yes | Class needs a board | Omit preflop records |
| A-6 | `foldChance` only on pure bluffs; `breakEvenFoldRate` on every bluff (semi-bluffs too); both null on 'value'. | yes | AC#3: semi-bluff has same fields, no fold chance | Null break-even on semi-bluffs |
| A-7 | Delivery through a callback seam `PlaytestSeams.onBet`, not stored on PlayedHand; only for engine-accepted actions, in order; no record built without `onBet`. | yes | Keeps PlayedHand/CLI output unchanged, O(1) memory | A `bets` array on PlayedHand |
| A-8 | `valueDecision` stores the value action's type (fold/check/call/bet/raise). | yes | AC#3 says "value decision 'check'" | Store the full Action |
| A-9 | Reason strings live in `src/bots/bluff.ts` (`BluffReason`), mapped from `BluffRule` by a `Record<BluffRule, BluffReason>`, so TASK-16.3/16.4 must name a reason when adding a rule. | yes | One source of truth, enforced by the typechecker | Strings only in the playtest module |

## Clarifications and decisions
- Q-1 (raised by the builder, auto-accepted, recommended option 1): the locked TASK-6.19 test pins `PlaytestSeams` to exactly 3 keys; adding `onBet` made it 4. The locked test `tests/playtest/style-bots.acceptance.test.ts` was edited to add `onBet: true` and expect 4 keys. The pin stays exact. Alternatives rejected: a separate BetSeams interface, another delivery route. Logged as an unlock under TASK-6.19.
- No other questions; no escalations.

## What was built
- Bot decisions now have traced twins that return the action plus why: `riverBluffTrace` (src/bots/bluff.ts), `decideTagTraced` (tag.ts), `decideStyleTraced` (decide.ts). `riverBluff`, `decideTag` and `decideStyle` are now `.action` of the traced versions, so behaviour and random draw order are unchanged. The app worker still calls `decideStyle`.
- `src/playtest/bet-record.ts` (new): `BET_REASONS`, `BetReason`, `BetRecord`, `DecisionTrace`, `DecisionSink`, `betRecord`. A record holds hand, actionNumber, seat, style, street, action, reason, handClass, liveOpponents, betsOnStreet, checkedThisStreet, valueDecision, foldChance, breakEvenFoldRate.
- `src/playtest/policy.ts`: optional sink on `seededTagPolicy` and on bot seats of `seatStylesPolicyFactory`.
- `src/playtest/runner.ts`: `PolicyFactory` takes a sink, `PlaytestSeams.onBet`, record emission in `playHand` (only for engine-accepted bot bets/raises), `allTag` forwards the sink.
- Tests: `tests/playtest/bet-record.acceptance.test.ts` (AC#1-5), `tests/playtest/bet-record.test.ts` (betRecord edge rules, sink plumbing, traced = action-only), plus the Q-1 seam-pin edit.
- Unchanged: app worker, hand record, session record, storage, engine, UI (diffed against v1.1.0). No new dependency.

Example: `runPlaytest({ hands: 1000, seed: 42, size: 6, lineUp: 'Mixed' }, onHand, { onBet })`.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | acceptance AC#1 | PASS | Hand 790: seat 6 river bet 8 = TAG 'river bluff' (unseeded decideTag is a check); seat 4 flop bet 4 = Maniac 'value' |
| SPEC-02 | AC#2 | acceptance AC#2 | PASS | Judge recount: 2,231 records = 2,231 bot bets/raises, one each; 2,216 value, 15 river bluffs, all TAG; no seat-1 records; 0 violations |
| SPEC-03 | AC#3 | acceptance AC#3 | PASS | Hand 790: air, 2 live opponents, betsOnStreet 0, foldChance 17/105 (0.1619), break-even 8/94 (0.0851); semi-bluff record has foldChance null |
| SPEC-04 | AC#4 | acceptance AC#4 | PASS | Worker request/response keys, PlayerView keys, hand record and IndexedDB read-back contain no reason fields; no traced symbols in src/ outside bots/ and playtest/ |
| SPEC-05/06 | AC#5 | acceptance AC#5 + git diff v1.1.0 | PASS | v1.1.0 key sets exact; record code diff empty |
| SPEC-07/08 | edges, DoD | unit tests | PASS | Traced = action-only, draws consumed identically; a run with onBet is byte-identical to one without |
| SPEC-09 | suite | lint, typecheck, npm test, test:slow, e2e | PASS | 543 files / 2130 tests passed (12 files, 69 tests skipped), coverage met; e2e 900 passed; test:slow 131 passed, 3 expected failures (TASK-16.7: tag-short-handed 3 and 4 seats, check-styles-three-seats) |
| SPEC-10 | DoD#5 | `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles` | PASS | TAG 18.8/14.4/60.5; Station 59.7/7.1/17.7; Maniac 55.6/53.0/82.3; Rock 8.4/7.0/50.0; 40,280 showdowns; user 1.67 BB/100 (CI 0.76-2.58); identical to TASK-16.1 "After" |

- Judge round 1: PASS, no failed items, no blocking findings. Mutation probes (reason forced to 'value', sink on user seat, recording rejected bets, not counting the big blind) each failed the new tests.
- Gates: 6 runs; build-1..4 failed only because they overlapped the builder's own background test runs (coverage lock, load timeouts), not code failures. Final gate has two budget warnings (below).

## Review
Round 1: code review had no blocking findings; security review skipped (no storage, network, parsing, rendering, dependency or CI change).

### Non-blocking review notes (deliberately not fixed)
- NIT `src/playtest/runner.ts:293`: record emission matches the traced decision to the played action by reference equality (`traced?.decision.action === action`). A policy wrapper that copies the action would silently drop records. Judge J-1-01: because of this match, the per-decision sink clear is redundant (equivalent mutant). Below the value bar.
- MINOR size: 795 changed lines vs budget 640 and 9 files vs 8 (tests 352+185 lines vs budgeted 330+100; the extra file is the approved Q-1 seam-pin edit). Accepted.

## How to try it
- `npx vitest run tests/playtest/bet-record.acceptance.test.ts tests/playtest/bet-record.test.ts`
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- `npm run test:slow` (expect the 3 TASK-16.7 failures)

## Run metrics
Questions 1 (auto-accepted) · assumptions logged 9 (A-1..A-9, in spec) · review rounds 1 · judge rounds 1 · gate runs 6 · escalations 0 · changed lines 795 across 9 files.

## Known limitations and follow-ups
- Records exist only in the harness; nothing prints or counts them yet. TASK-16.6 (CLI bluff figures) and TASK-16.10 (audit) already own consuming them.
- `continuation-bet bluff` and `semi-bluff` reasons exist but no rule produces them until TASK-16.3/16.4; the Record mapping forces those tasks to name a reason (A-9).
- 3 slow-test failures remain, owned by TASK-16.7 (existing task).
- No new follow-ups to create. [trainer] none. Not tracked (infra, below the value bar): the reference-equality match in runner.ts (no failure today; a copying wrapper would drop records, but none exists); gate runs colliding with background vitest runs (builder-caused, no real failure).

## Lessons for the factory (proposals — not applied)
- Four gate runs were wasted by overlapping the builder's own background vitest/test:slow runs (coverage directory lock, load timeouts). Proposal: builder instruction to run gates only when no other test process is running.
- A locked test pinned an exact key list that the spec necessarily extends; this cost a blocked build and a Q-1 round trip. Proposal: the spec writer should grep locked tests for exact-shape pins (key lists, `toEqual` on interfaces) of any interface the spec extends and list the unlock up front.
- Test budget (330+100 lines) was underestimated by about 100 lines; consider budgeting tests at about 1.5x for new-seam stories.
