---
id: doc-233
title: 'TASK-5.3: Read every sit-and-go chip amount without a $ sign'
type: other
created_date: '2026-11-30T06:03:00Z'
updated_date: '2026-11-30T06:03:00Z'
---
# TASK-5.3: Read every sit-and-go chip amount without a $ sign

Status: Done · Completed: 2026-11-29 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-008 (REQ-008.7) · Branch: doit/TASK-5.3

## What was asked
A sit-and-go is played in tournament chips, so every amount it shows must be a plain grouped number such as `1,460`, with no `$`. Six acceptance criteria cover the table, the action log, the hint card, Hand Review, a 50-hand sweep, and cash games keeping `$`. TASK-3.19 had already made the Table screen unit-aware. The one gap left was the Hand Review panel, which printed `$` in a sit-and-go. This story fixes that and pins the whole sweep with tests. Spec: doit/TASK-5.3/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The AC#1 scene ("flop, Ben has 1,460 and bet 40") is built directly at level-3 stakes (blinds 20/40) under a sit-and-go config. The engine has only level 1 until TASK-5.4 (`src/engine/sit-and-go.ts`), where a flop bet is 20. | yes | Only a level whose small bet is 40 can make "Bet 40" on the flop. Tests already build hands at chosen stakes. | Use a level-1 turn bet, or switch to a real level 3 once TASK-5.4 lands. |
| A-2 | The 50-hand sweep plays the user's move as the recommended move, so the user plays postflop and survives. The test asserts exactly 50 hands and a pinned replay-code seed (`[2, h, 0, 0]` for hand h). | yes | A preflop-only folder never opens a review. A calling station could bust before hand 50. | Always check/call, or play until the sit-and-go ends. |
| A-3 | The sweep checks the rendered HTML string, attributes included. In the Session Report it removes the literal `W$SD` first. | yes | Screen-reader labels are user-facing. Matches the existing chips check. | Check textContent only. |
| A-4 | The sweep runs in the default suite (120 s timeout), not in the slow group. Measured: about 0.5 s. | yes | Only speed/scale checks are opt-in. | Gate behind `TLH_SLOW_TESTS=1`. |
| A-5 | `Table` reads the unit for `onHandGraded` from a ref that follows `table.config`, like `externalRef`. | yes | The callback must stay stable between renders. | Add a `unit` field to `CompletedHand` (a wider change, since it is copied into stored records). |

## Clarifications and decisions
No questions were asked (`qa.md`: no ask items). D-1: the review functions take a trailing optional `unit` (default `'dollars'`). D-2: the `W$SD` stat label is a stat name, not money, so it is not renamed.

## What was built
`resultText`, `reviewSummary` and `storedReviewEntries` in `src/table/review.ts` take an optional `unit: AmountUnit`, defaulting to `'dollars'`. Move texts and the result text format through `amountText` instead of `dollars`. The Table, action log, bet chips and hint already used the unit-aware formatter, so they needed no source change.

- `src/table/review.ts`: unit parameter on the review functions.
- `src/ui/table/Table.tsx`: `reviewHeader` passes `amountUnit(table.config)` to `reviewSummary`. A `unitRef` synced from `table.config` is read in `onHandGraded` for `storedReviewEntries` (A-5).
- `tests/support/table-scenarios.ts`: new `flopBetTable` and `flopBetFinished` scenarios. The user-move loop is extracted into a private `playUserMoves`.
- `tests/table/money.test.ts`: review text uses the given unit and defaults to dollars.
- `tests/ui/sit-and-go-chips.acceptance.test.tsx` (new): SPEC-01..04 sit-and-go and SPEC-06 cash.
- `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` (new): seeded 50-hand sweep.
- `e2e/sit-and-go-chips.spec.ts` (new): browser flow in Chromium and WebKit, with axe and same-origin checks.

No new dependencies. No change to `src/engine`, `src/bots`, `src/advice` or `src/stats`.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 flop seat, chip, pot | vitest render | PASS | Stack 1,460, "This street 40", "Bet 40", "Pot 160", no `$` |
| SPEC-02 | AC#2 action log | vitest + browser | PASS | Log reads "Ben posts small blind 10", "You raise to 40" |
| SPEC-03 | AC#3 hint card | vitest + browser | PASS | Action in Fold/Call 40/Raise to 80, no `$` |
| SPEC-04 | AC#4 review entries and header | vitest; fails on base src | PASS | Call 40 x2, "You lost 80" |
| SPEC-05 | AC#5 50-hand sweep | seeded sweep; fails on base src | PASS | 50 hands, about 0.5 s, no `$` in any render, report clean after removing `W$SD` |
| SPEC-06 | AC#6 cash keeps `$` | vitest + browser | PASS | `$146`, "Bet $4", "Call $4", "You lost $8" |
| SPEC-07 | review functions by unit | unit test; fails on base src | PASS | 999 / 1,000 / 1,234,567; "You broke even" |
| SPEC-08 | browser Hand Review | Playwright, Chromium and WebKit | PASS | axe and same-origin clean |
| SPEC-09 | lint, typecheck, tests, coverage, headless boundary | `npm run lint`, `typecheck`, `npm test` | PASS | 1754 tests passed, 66 skipped (pre-existing) |
| SPEC-10 | golden and browser flows | `vitest run tests/golden`, `npx playwright test` | PASS | 300 golden tests, 593 e2e passed, 21 skipped |
| SPEC-11 | CI green, doc, DoD n/a | `gh run list` | PASS | CI and Visual succeeded on 9fe43b1e. Doc published in the docs step. |

- Gates: 2 runs. Gate 1 failed on two timeouts in unrelated slow bot tests (`tests/bots/maniac.acceptance.test.ts`, `tests/playtest/check-styles.acceptance.test.ts`). It ran while the builder's full Playwright run was still going, so this was CPU contention. Gate 2 passed when run alone.
- Judge round 1: PASS, 11/11 items, all ACs and DoD items checked, integrity clean. The judge also ran its own holdout: 40 seeded hands per game type, a real browser sit-and-go (Chromium and WebKit) and a cash game. Sit-and-go reviews with Call, Raise and results showed chips. Cash showed `$`.
- Mutation check by the builder: dropping `'chips'` from the sweep's `storedReviewEntries` makes the sweep fail.

## Review
Round 1 (code and security): no blocking findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR `e2e/sit-and-go-chips.spec.ts:unitref-wiring-guarded-only-incidentally`: the e2e is the only test of the `onHandGraded` to `storedReviewEntries(..., unitRef.current)` wiring and checks only that the panel has no `$`. The judge closed it directly in its holdout (see below).
- NIT `tests/support/table-scenarios.ts:nested-ternary-stacks`: the nested ternary for stacks would read better as two named values.

## How to try it
- `npx vitest run tests/ui/sit-and-go-chips.acceptance.test.tsx tests/ui/sit-and-go-no-dollar.acceptance.test.tsx tests/table/money.test.ts`
- `npx playwright test e2e/sit-and-go-chips.spec.ts`
- In the app: New game, Sit-and-go, play a hand, open Hand Review. Amounts read "Call 20" and "You lost 120".

## Run metrics
Questions 0 · assumptions logged 5 · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · sendbacks 0. Changed lines: not recorded in the artifacts.

## Known limitations and follow-ups
No tracked follow-ups.

### Not tracked (below the value bar)
- The MINOR `unitref-wiring-guarded-only-incidentally` finding: the judge verified it directly in its holdout. Sit-and-go reviews with Call, Raise and results showed chips on hand 1, hand 2 and a showdown hand.
- NIT `nested-ternary-stacks`: readability only.
- A-1 scene vs the real levels: once TASK-5.4 adds the level schedule, the scene could use a real level 3.
- Shared e2e helper `checkOrCall` matches only `Call $n`, so the new spec has its own chip-aware version. Folding the two together is optional.

## Lessons for the factory (proposals — not applied)
- Gate 1 failed from CPU contention with the builder's concurrent Playwright run. Proposal: tell builders not to start the gate while a full Playwright or vitest run is still going. This cost one gate run.
