---
id: doc-308
title: 'TASK-17.2: River bet ranges keep the balanced share of Air and missed draws'
type: other
created_date: '2026-12-14T21:52:00Z'
updated_date: '2026-12-14T21:52:00Z'
---
# TASK-17.2: River bet ranges keep the balanced share of Air and missed draws

Status: Done · Completed: 2026-12-14 · Epic: TASK-17 — Get hints and grades that account for bluffs · Milestone: m-5 · Requirements: REQ-113.2, 113.3, 113.4, 113.5, 113.7, 113.8, 114.1, 114.2 · Branch: doit/TASK-17.2

## What was asked
TASK-17.1 gave flop and turn bets a balanced bluff share. A river bet still dropped every Air combo. This story applies the same rule on the river: a river bet keeps the k Strong and Pair combos plus a = floor(k / (P + 1)) combos chosen from Air and Draw together (a Draw on the river is a missed draw), lowest showdown value first. Bots and hints share the narrowing, and bots never pass observed stats. The golden suite, earlier tests and the Mixed 6-max `--check-styles` figures are re-checked and recorded. Spec: doit/TASK-17.2/spec.md.

## Assumptions made without asking — please review
Every item below was auto-accepted (autopilot, recommended option). Nothing was asked of the user (0 questions).

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `narrowRange` picks the river rule from the board: `bet`, P given and 5 board cards means value = Strong + Pair and bluff pool = Air + Draw. No new parameter. | yes | `estimateOpponentRanges` always passes the street's own board. | Add an explicit street argument |
| A-2 | Without P a river bet keeps the old Strong/Pair/Draw filter. | yes | Existing comparisons keep meaning "every Air dropped". | Make P required on the river |
| A-3 | Air and Draw are ordered together by `airKey` (high rank, low rank, high suit, low suit). Draw is not a tie-breaker. | yes | REQ-113.2/113.3 say "Air and Draw together" in one order. | Draws before or after Air |
| A-4 | River P = `potInBetsBefore(view, seat, 'river')`, same as other streets. | yes | One definition on every street. | none needed |
| A-5 | Golden changes are logged in a new section of `docs/advice/golden-spots.md`. | yes | One place for every golden change. | Story doc only |
| A-6 | games AC#7 moves from seed 45 to seed 47 (not 46). | yes | Seed 45 has 0 side pots in 1,000 hands; 47 has 4 (9 in 10,000), the widest margin. | Seed 46 |

## Clarifications and decisions
No questions. Decisions, all auto-accepted per qa.md (precedent TASK-17.1 Q-1/Q-3/Q-5/Q-8):
- D-1 Implement the rule inside `narrowRange` and drop the river guard in `estimateOpponentRanges`.
- D-2 Re-author the 2 river golden spots that stopped being clear-cut (table below).
- D-3 Rewrite TASK-17.1's unit test "river bets keep today's rule" to the new rule (it pinned the behaviour this story replaces).
- D-4 Re-pin moved seeds and indices only, each with a `TASK-17.2:` comment; no assertion removed or loosened.
- D-5 The 3 slow files already red on main stay unedited (TASK-16.7 owns them).
- D-6 Re-pin `e2e/review.spec.ts` River entry Major error to Minor error (badge `rgb(163, 21, 28)` to `rgb(154, 91, 0)`) instead of finding another deal. Calling a river bet whose range now holds missed draws really is a smaller error. Still unlocked under TASK-9.1 and TASK-15.2.

## What was built
- `src/advice/ranges.ts` (about 20 lines): river branch in `narrowRange`; `estimateOpponentRanges` passes P for river bets; doc comments updated. Recommended actions in the golden set do not change.
- `tests/advice/river-bluff-share.acceptance.test.ts` (new, 7 tests): exact ordered combo lists, bot/hint parity via an `estimateOpponentRanges` spy, and a bot with 30+ observed hands passing no observed stats on all 4 styles.
- `tests/advice/bluff-share.test.ts`: D-3 rewrite.
- Docs: `docs/advice/range-model.md` (river row, river rule, worked 5h3h example, bots and hints share the narrowing), `docs/advice/postflop-rules.md`, `docs/advice/golden-spots.md`.
- Changed: 12 files in the gate (579 lines), 20 files including doit artifacts.

### Golden change table (docs/advice/golden-spots.md, TASK-17.2 section)
Nine river spots moved numbers, two stopped being clear-cut. Recommended actions changed: none. The 9 graded examples kept grade, rule id and margin.

| Old id | New id | Reason |
|---|---|---|
| `fr-river-utg-call-aks` | `fr-river-utg-call-77` | AKs equity fell 31.5 to 16.0 against 16 required (fold only Minor, margin 0): the big blind's river bet range keeps 6 missed draws and 6 Air instead of 29 missed draws. No non-pair hole cards stay clear-cut on that line and board. Same line and board, hole cards now 7s 7d, margin 18.2. |
| `fr-river-utg-fold-jts` | `fr-river-utg-fold-jts` | Equity rose 4.5 to 14.6 against 16 (call only Minor, margin 1.4); no hole cards reach 10 on the old board. Id kept (TASK-17.1's locked test needs it): same line and Jc Tc, river 2s becomes 9s, margin 11.5. |

### Re-pins and owners (no assertion removed or loosened)
| File | Owner | Re-pin |
|---|---|---|
| `tests/bots/calling-station.acceptance.test.ts` | TASK-6.3 | Example B: point 286 became a preflop view; now point 29 = fold[29] (flop 6d 9c), new code, seed and draw. Station calls 4, TAG folds. |
| `tests/bots/maniac.acceptance.test.ts` | TASK-6.4 / TASK-6.25 | Example H: point 98 became a flop view; same 8s 8d river view is now point 235 = call[28]. Maniac raises to 16, TAG calls. B and C did not move. |
| `tests/playtest/games.acceptance.test.ts` | TASK-1.16 | AC#7 seed 45 to 47 (A-6). |
| `tests/golden/postflop-spots.json` | TASK-7.14 | The two spots above. |
| `e2e/review.spec.ts` | TASK-9.1 / TASK-15.2 | River grade Major to Minor error, 4th badge colour (D-6). |
| `tests/playtest/cli.test.ts` | cli | First Mixed 6-max replacement hands `['17',0],['18',1]` to `['41',0],['42',1]`. |
| `tests/advice/bluff-share.test.ts` | TASK-17.1 (unit file, not locked) | River test rewritten (D-3). |

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..07 | AC#1..7 river share, order, too-few rule, bot/hint parity, no observed stats | new acceptance test, 47 asserts; judge holdout of 600 random boards and 9 P values vs an independent oracle | PASS | judge/round-1.json |
| SPEC-08..13 | unit rewrite, golden, re-pins, docs | `npm test`, golden suite, docs grep | PASS | gates/build-1.json, fix-2.json |

- `npm test`: 540 files passed, 12 skipped; 2,113 tests passed, 69 skipped; coverage thresholds met. Lint, typecheck and format clean.
- `npm run e2e` (Chromium and WebKit): 900 passed, 48 skipped.
- `npm run test:slow`: 33 files, 134 tests, 130 passed, 4 failed. These are the 4 expected opt-in failures, still owned by TASK-16.7, files unedited. The figures improved:

| Test | Limit | Base | Now |
|---|---|---|---|
| `postflop-folding` AC#2, 6-max all-TAG WTSD | 42 | 46.9 | 43.4 |
| `tag-short-handed-playtest`, 3 seats WTSD | 42 | 49.0 | 45.8 |
| `tag-short-handed-playtest`, 4 seats WTSD | 42 | 48.5 | 44.9 |
| `check-styles-three-seats`, 3-seat TAG aggression | > 65 | 62.1 | 62.6 |

The base figures are the spec-time ones, not re-measured in the build. The games AC#7 1,000- and 10,000-hand runs pass on seed 47.

- Mixed 6-max `--check-styles` (100,000 hands, seed 42, `--size 6 --lineup mixed`). Base `a2073a5` re-measured, then this change; both exit 0 with `Style check: passed`. The judge re-ran it and got identical figures.

| Style | VPIP | PFR | Aggression |
|---|---|---|---|
| TAG | 18.8 to 18.8 | 14.4 to 14.4 | 59.1 to 59.6 |
| Calling station | 59.7 to 59.7 | 7.1 to 7.1 | 18.6 to 18.4 |
| Maniac | 55.6 to 55.6 | 53.0 to 53.0 | 82.6 to 82.5 |
| Rock | 8.4 to 8.4 | 7.0 to 7.0 | 49.8 to 50.5 |

  Ended at showdown 41,482 to 40,276. User seat (TAG) 2.10 BB/100 (CI 1.18 to 3.03) to 1.75 BB/100 (CI 0.84 to 2.65).
- Judge round 1: PASS, no failures, no escalations; integrity check found no test-input recognition or loosened assertions.

## Review
Round 1: code review had one MINOR finding, no blockers. Security review skipped (pure advice logic, tests, data and docs; no storage, network or dependency change). No send-backs.

### Non-blocking review notes (deliberately not fixed)
- MINOR `e2e/review.spec.ts:28`: the REVIEW_WORDS doc comment still says the hand grades "turn and river Major error"; the River entry is now Minor. Comment-only, no assertion affected. Suggested wording: "flop Fold graded Minor error, turn Major error, river Minor error since TASK-17.2".

## How to try it
- `npx vitest run tests/advice/river-bluff-share.acceptance.test.ts tests/golden`
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- `npm run test:slow` (4 failures expected until TASK-16.7)
- `npx playwright test e2e/review.spec.ts`

## Run metrics
Questions 0 · assumptions logged 6 (all auto-accepted) · review rounds 1 · judge rounds 1 · gate runs 2 · send-backs 0 · escalations 0 · changed lines 579 (gate count).

## Known limitations and follow-ups
- All-TAG WTSD is still above 42 (43.4 / 45.8 / 44.9) and 3-seat TAG aggression is 62.6, not above 65: already owned by TASK-16.7 (no new task).
- The REQ-114.3 river-call break-even playtest belongs to TASK-16.15; hint timing to TASK-17.3.
- [trainer] Reword the stale REVIEW_WORDS comment at `e2e/review.spec.ts:28` (comment only). Not tracked, below the value bar, unless a planned story already touches that file.

## Lessons for the factory (proposals — not applied)
- Two of the seven re-pinned tests (calling-station B, maniac H) hold points found by indexing into a decision stream, so any advice change moves them. A spec-time rule to prefer an index-independent selector when re-pinning would cut churn. Not a failure in this run, as the prototype found the new points ahead of the build.
- The review caught a comment the builder left stale after a re-pin. Add a build checklist line: after changing a pinned value, grep for prose that repeats the old value.
