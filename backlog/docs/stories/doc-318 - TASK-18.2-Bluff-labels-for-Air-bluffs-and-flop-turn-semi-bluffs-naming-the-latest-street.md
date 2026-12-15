---
id: doc-318
title: >-
  TASK-18.2: Bluff labels for Air bluffs and flop/turn semi-bluffs, naming the
  latest street
type: other
created_date: '2026-12-15T14:15:00Z'
updated_date: '2026-12-15T14:15:00Z'
---
# TASK-18.2: Bluff labels for Air bluffs and flop/turn semi-bluffs, naming the latest street

Status: Done · Completed: 2026-12-15 · Epic: TASK-18 — Bot bluffing · Milestone: m-6 · Requirements: REQ-115 (.2, .3, .4, .7; .1/.5/.6 kept from TASK-18.1) · Branch: doit/TASK-18.2

## What was asked
TASK-18.1 labelled only a shown bot's missed-draw river bet. This story widens the Hand Review bluff label. For each shown bot, look at the flop, turn and river streets where it bet or raised. Keep the streets where its hand was Air or a Draw on that street's board, and name the latest one. Examples: "Ben bluffed the flop with queen high.", "Ben semi-bluffed the turn with a flush draw.", and the 18.1 river text. Placement, markup, ordering and who can be labelled are unchanged. Spec: doit/TASK-18.2/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | A street counts for a seat when a public action on that street (flop/turn/river) is a `bet` or `raise` by that seat. Preflop never counts. | yes | Public actions are the only allowed source; same rule as the merged river label. | Change the filter in `bluffLabels` (e.g. count calls). |
| A-2 | A flop/turn semi-bluff label describes the draw as it stood then, even if it completed later (flop flush-draw bet, flush made, river value bet gives "semi-bluffed the flop with a flush draw."). | yes | The river value bet is Strong and does not count; REQ-115.2 says latest Air/Draw street. | Drop the label when the draw later completed. |
| A-3 | Rank words reuse `RANK_NAMES[...].one` (two ... ace, lower case). | yes | Reuse; matches the task's list. | Use a local table. |
| A-4 | Test scene `REVIEW_BEN_AIR_FLOP`: Ben Q♣ 8♦ bets the flop on K♥ 7♥ 2♣, calls the turn, checks the river; user A♥ K♠ wins. | yes | Reuses the known-legal move pattern of `REVIEW_BEN_BLUFFS`. | Any deck where Ben bets the flop with Air. |
| A-5 | Docs heading stays "Bluff labels" (now "TASK-18.1, TASK-18.2"); the "not labelled yet" sentence is removed. | yes | That sentence became false. | Separate section. |

## Clarifications and decisions
No questions were asked of the user. The decisions below were auto-accepted in autopilot at their recommended option (qa.md). List them for review.
- Q-1 / D-3: A board-made river straight or flush is never a bluff street (extends TASK-18.1 Q-1 to every class). The label falls back to the latest earlier bluff street, or none.
- Q-2 / D-4: AC#6's premise ("flop semi-bluff then river Air") cannot occur. Once a hand is a Draw it stays Draw, Pair or Strong, never Air. AC#6 is verified with two equivalent hands, each giving one line that names the river: flop flush-draw bet then river missed-draw bet, and flop Air bet then river Air bet. The Backlog AC text was intentionally not reworded, so the numbering is kept. The reading is recorded in the task notes.
- Q-3 / D-5: Playwright/axe coverage comes from one additive test, "Hand Review with an air bluff label", in the locked `e2e/a11y-sweep.spec.ts` (owner TASK-13.11), on a new `'review-air-bluff'` scene. No new e2e file or journey.
- D-1: A single exported `bluffHand(hole, board)` in ranges.ts gives Air or Draw-with-kind. `missedDrawKind` is re-expressed through it with identical results.
- D-2: Streets are walked flop, turn, river on `board.slice(0, 3|4|5)`. The last qualifying street wins, so each bot gets at most one label.

## What was built
- `src/advice/ranges.ts`: new exports `DrawKind`, `BluffHand`, `bluffHand(hole, board)`. `MissedDraw` is kept as an alias of `DrawKind`.
- `src/table/review.ts`: `bluffLabels` walks flop, turn and river and builds three texts: "bluffed the <street> with <rank> high.", "semi-bluffed the <street> with <a flush draw | a straight draw | a flush and straight draw>.", and the 18.1 river text "bluffed the river with a missed <draw>."
- Test support: scene `REVIEW_BEN_AIR_FLOP` (`tests/support/table-scenarios.ts`), scene `'review-air-bluff'` (`e2e/support/table-scenes.tsx`, `e2e/support/table-harness-bundle.ts`).
- `docs/ui/review.md`: the "Bluff labels" section covers every text with an example.
- No change to the panel, Table, styles, bots, playtest, storage or CI.
- User-visible change: the storyboard SHOWDOWN scene now also shows "Ben bluffed the flop with three high." (Ben 2♦ 3♠ bets the flop on K♠ 9♦ 4♣). No test pinned its absence.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..09 | AC#1-8 | `tests/table/bluff-streets.acceptance.test.ts` (locked) | pass | Judge ran it |
| SPEC-10 | AC#1, 4, 5 | unit `bluffHand` in `tests/advice/ranges.test.ts` | pass | gate 2 |
| SPEC-11 | AC#3 | `tests/ui/review-air-bluff.acceptance.test.tsx` (locked) | pass | gate 2 |
| SPEC-12 | a11y, e2e | `npm run e2e -- e2e/a11y-sweep.spec.ts e2e/review-bluff.spec.ts` | pass | 18 passed, Chromium + WebKit |
| SPEC-13 | docs | docs section read against spec | pass | judge |
| SPEC-14 | lint, typecheck, tests | `npm run lint && npm run typecheck && npm test` | pass | 558 files, 2228 tests passed, 69 skipped; coverage 91.2% statements |
| SPEC-15 | scope | git diff of forbidden paths is empty | pass | judge |
| SPEC-16 | e2e, publish | full `npm run e2e`: 906 passed, 48 skipped | pass | build-log. Branch CI was not run before the judge. Main CI runs after merge. |

- Gates: run 1 FAIL, only because `npm test` started while the builder's own coverage run held the coverage directory lock, not a code failure. Run 2 PASS (410 changed lines against a budget of 420, 10 files against 10).
- Judge round 1: PASS 16/16. An independent model matched `bluffLabels` on 20,000 random showdowns, plus a real-browser check in Chromium and WebKit.
- No locked tests were re-pinned. The slow suite was not run (no bot change).

## Review
Round 1: 0 blocking findings.

### Non-blocking review notes (deliberately not fixed)
- NIT: an `as { one: string }` cast on the `RANK_NAMES` lookup (`src/table/review.ts:338`).

## How to try it
`npm test`, then `npm run e2e -- e2e/a11y-sweep.spec.ts e2e/review-bluff.spec.ts`. In the app or storyboard, open Hand Review after a showdown where a bot bet the flop with Air.

## Run metrics
Questions asked 0 (3 auto-accepted decisions) · assumptions logged 5 · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines 410 (10 files).

## Known limitations and follow-ups
- Bluff-catching tips (REQ-116) stay with TASK-18.3/18.4.
- Branch CI had not run before the judge. Confirm main CI after merge.
- No other follow-ups identified.

## Lessons for the factory (proposals — not applied)
- The first gate failed because the builder's own `npm test` coverage run overlapped the stop-hook gate (shared coverage directory lock). Proposal: have the builder prompt say to finish or kill any coverage run before ending the turn, or have the gate use its own `--coverage.reportsDirectory`. [infra] It caused a real, though harmless, failed gate run.
