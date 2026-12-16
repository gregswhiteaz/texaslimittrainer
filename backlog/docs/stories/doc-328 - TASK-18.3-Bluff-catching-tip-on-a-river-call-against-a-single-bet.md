---
id: doc-328
title: 'TASK-18.3: Bluff-catching tip on a river call against a single bet'
type: other
created_date: '2026-12-16T07:26:00Z'
updated_date: '2026-12-16T07:26:00Z'
---
# TASK-18.3: Bluff-catching tip on a river call against a single bet

Status: Done · Completed: 2026-12-16 · Epic: TASK-18 — Review the hand · Milestone: m-6 · Requirements: REQ-116 · Branch: doit/TASK-18.3

## What was asked
When the user calls the only bet on the river, the Hand Review entry for that decision shows a separate line after the explanation. Example: "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)."

- The second percentage equals the entry's Required equity.
- Amounts use dollars in cash games and plain chips with thousands separators in Sit & Go.
- No tip on flop or turn entries, or on river entries where nothing was owed.
- The tip never says whether the bettor was bluffing.
- The explanation stays at three sentences or fewer.
- No change to the stored hand record.

Spec: doit/TASK-18.3/spec.md.

## Assumptions made without asking — please review
Autopilot made these without asking. Nothing here is a user decision.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `c` (amount to call) and `w` (pot to win) come from `callOdds`, the same numbers the advice uses. On a short all-in call, `c` is the chips the user can actually put in and `w` is the capped pot. `b` and `P` come from the public actions. | yes | REQ-116.3 says `r` is the required equity already shown. This keeps `r` equal to Required equity in every case. | Use the full amount owed and the uncapped pot. `r` would then differ from Required equity on short all-ins. |
| A-2 | Scope gate: a tip appears only on the river, for a `call`, with chips owed and exactly one river `bet`/`raise` before the decision. All other river entries show no tip until TASK-18.4. | yes | The task text says folds, raises and bet-then-raise belong to the next story. | Lift the gate (that is TASK-18.4). |
| A-3 | "1 in n" is computed with integers from the exact fraction: `n = floor((2(P+b)+b) / 2b)`, halves up. It is not computed from the rounded percentage. | yes | Avoids float error at the 4.5 and 5.5 boundaries that AC#3 pins. | `Math.round(100/pct)`. |
| A-4 | Percentages use the existing `toPct` and `formatPct`, the same pair that formats Required equity. | yes | Reuse. `r` is then character-identical to Required equity. | A local rounding helper. |
| A-5 | The bet/raise word is the bettor's recorded action type. | yes | REQ-116.2. `raise` only becomes reachable in TASK-18.4. | Always "bet". |
| A-6 | The e2e scene `REVIEW_BLUFF_CHECK` is AC#1's hand. The existing `review-bluff`, `review-shown` and `review-header` scenes also gain a tip. | yes | One scene shows AC#1 literally in the browser. Nothing pinned the tip's absence. | Reuse an existing scene. |

## Clarifications and decisions
No questions were put to the user. Q-1 to Q-3 were AUTO-ACCEPTED by autopilot (recommended option), NOT user decisions. Details are in `doit/TASK-18.3/qa.md`.

- Q-1 (auto-accepted): the tip is a plain `<p data-part="bluff-check">` directly after the explanation. It sits before the short-stack note and "Opponent ranges", with no role or aria-live.
- Q-2 (auto-accepted): the tip is styled like the explanation (14 px, `#c9ced6`) by adding its selector to the explanation's CSS rule.
- Q-3 (auto-accepted): one additive test in the locked `e2e/a11y-sweep.spec.ts` (owner TASK-13.11, unlocked for this additive edit only). It uses a new `review-bluff-check` scene registered with axe. No new e2e file.

Design decisions:
- D-1: `callOdds(view)` is extracted from `recommendPostflop`, so there is one definition of `c` and `w`.
- D-2: the tip is computed at display time and stored in an optional in-memory `StoredReviewEntry.bluffCheck`. Nothing is added to the hand record.
- D-3: `bluffCheckTip` reads only public view data, the action, names and the unit. It cannot depend on shown cards (REQ-116.7).

## What was built
- `src/advice/postflop.ts`: exported pure `callOdds(view)` returning `{ owed, callAmount, pot }`. It is a verbatim move out of `recommendPostflop`.
- `src/table/review.ts`: exported `bluffCheckTip(view, action, names, unit)`. `storedReviewEntries` sets `bluffCheck` from it.
- `src/ui/table/ReviewPanel.tsx`: renders the tip right after the explanation.
- `src/ui/styles.css`: the tip shares the explanation's rule.
- `docs/ui/review.md`: a "Bluff check tip (TASK-18.3)" section with the formulas and an example, plus a `bluff-check` row.
- Test support: `sitAndGoTableAfter`, `REVIEW_BLUFF_CHECK` and `REVIEW_BEN_VALUE_CALLED` in `tests/support/table-scenarios.ts`. The `review-bluff-check` scene is in `e2e/support/table-scenes.tsx` and `e2e/support/table-harness-bundle.ts`.
- Tests: `tests/table/bluff-check.acceptance.test.ts`, `tests/table/bluff-check.test.ts`, `tests/ui/review-bluff-check.acceptance.test.tsx`, and an additive test in `e2e/a11y-sweep.spec.ts`.

Formulas: `f = b/(P+b)`, `r = c/(w+c)`, and "1 in n" is the nearest whole number of (P+b)/b (halves up). Example call: `bluffCheckTip(view, 'call', names, unit)` returns the sentence, or `null` outside the scope gate.

No new dependencies. The hand record, storage, workers, bots, playtest, package.json and CI are unchanged (SPEC-13).

Visible side effect: three existing review scenes (REVIEW_BEN_BLUFFS, REVIEW_DEE_MUCKS, REVIEW_LOST_48) now show a tip, because the user calls a single river bet in each.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 to 06, 08 | AC#1 to 6, 8 | acceptance `tests/table/bluff-check.acceptance.test.ts` | PASS | Exact AC strings asserted. Judge also saw the AC#1 text in Chromium and WebKit. |
| SPEC-07 | AC#7 | acceptance `tests/ui/review-bluff-check.acceptance.test.tsx` | PASS | Tip is its own element directly after the explanation. |
| SPEC-09 | DoD#1 | `e2e/a11y-sweep.spec.ts::Hand Review with a bluff-catching tip` | PASS | Chromium and WebKit, axe has no serious or critical violations. |
| SPEC-10 to 12 | DoD#4, AC#1, AC#6 | unit `tests/table/bluff-check.test.ts` | PASS | `callOdds` matches `recommendPostflop`. Scope gate and naming covered. |
| SPEC-13, 14 | DoD#2 | diff check on protected paths and docs grep | PASS | No stored-format change. `docs/ui/review.md` updated. |
| SPEC-15 | DoD#3 to 5 | lint, typecheck, `npm test`, `npm run e2e` | PASS | See below. |

- `npm test`: 2312 passed, 77 skipped. Coverage 91.47% statements and 91.55% branches. The golden-spot suite passes.
- `npm run e2e`: 908 passed, 48 skipped, 0 failed.
- Gate build #1: PASS (550 changed lines, 12 files; the spec budget was 560 lines and 12 files).
- Judge round 1: PASS, 15/15 SPEC items, integrity PASS.
  - About 5,350 random river single-bet calls (cash and Sit & Go, 2 to 6 seats, 158 short all-in calls) matched an independent calculation, and `r` always equalled Required equity.
  - About 8,000 Sit & Go hands used chips with no `$`.
  - Out-of-scope river spots returned no tip.
  - A real-app run in Chromium and WebKit showed tips only on river calls, in the right place, with axe clean.
  - The one LOW finding (J-1-01) was that this story doc was not yet published. It is resolved by publishing this doc.
- All AC and DoD items are ticked.
- DoD#7 (`--check-styles` playtest) is N/A: there is no bot behaviour change.
- DoD#6: no slow tests were added.
- Branch CI has not run yet. This doc makes no CI claim.

## Review
Code review round 1: 0 findings. Security review skipped: the tip is a React text node with no HTML injection, and there is no storage, network, URL or dependency change (reason recorded in `reviews/round-1/security.json`).

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
- `npm test -- tests/table/bluff-check` and `npx playwright test e2e/a11y-sweep.spec.ts -g "bluff-catching tip"`.
- `npm run dev`: start a game, call a single river bet, then open the Hand Review.

## Run metrics
Questions asked: 0 (3 auto-accepted) · assumptions logged: 6 (state.json counter shows 0; the table above is authoritative) · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · sendbacks: 0 · changed lines: 550 across 12 files.

## Known limitations and follow-ups
- Until TASK-18.4, river folds, raises and calls facing bet-then-raise show no tip (A-2). TASK-18.4 already owns this, so there is no new task.
- Follow-ups: none new.

## Lessons for the factory (proposals — not applied)
None. The run went through with no send-backs or failures.
