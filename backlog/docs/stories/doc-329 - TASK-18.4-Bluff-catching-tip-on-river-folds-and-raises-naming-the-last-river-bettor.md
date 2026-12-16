---
id: doc-329
title: >-
  TASK-18.4: Bluff-catching tip on river folds and raises, naming the last river
  bettor
type: other
created_date: '2026-12-16T08:21:00Z'
updated_date: '2026-12-16T08:21:00Z'
---
# TASK-18.4: Bluff-catching tip on river folds and raises, naming the last river bettor

Status: Done · Completed: 2026-12-16 · Epic: TASK-18 — Review the hand · Milestone: m-6 · Requirements: REQ-116 (.1, .3, .4) · Branch: doit/TASK-18.4

This is the last story of the bot-bluffing dream's milestone m-6.

## What was asked
TASK-18.3 showed the bluff-catching tip only when the user called a single river bet. This story shows the same tip when the user folded or raised facing a river bet or raise. The tip names the last player who bet or raised on the river (the bet/raise word follows that player's action).
- b = that action's added chips. For a raise this is the raise-to amount minus the raiser's earlier river chips.
- P = the pot before that action, including earlier river bets.
- w = the pot when the user acts. c = what the user owed. r = c ÷ (w + c).
- The user's own choice never changes c or w. Spec: doit/TASK-18.4/spec.md.

## Assumptions made without asking — please review
Accepted by autopilot. They are not user decisions.
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `bluffCheckTip` drops its `action` parameter: `(view, names, unit)`. Fold, call and raise are the only legal choices when chips are owed, and all three show the same tip. | yes | Makes "own choice never changes c or w" true by construction. | Keep an unused `_action` parameter. |
| A-2 | The named action is the last river `bet`/`raise` in `view.actions`. b is its `added`, P is the sum of every earlier record's `added`, and the word is its type. A short all-in bet/raise is named like any other. | yes | Matches REQ-116.3/.4 literally. | Track the last aggressor via `currentBet` changes. |
| A-3 | The DoD browser check (Chromium + WebKit, axe) reuses the existing sweep test "Hand Review with a bluff-catching tip", because the markup and style are unchanged. No locked e2e file was edited. | yes | DoD forbids a new e2e journey. | Add a sweep scene (needs a locked-file edit, owner TASK-13.11). |
| A-4 | The AC#3 hand ends with the user calling Ben's raise and Ava calling. AC#2's ends with Ben calling the user's raise. | yes | Needed to finish the hand. The tip is computed before the user acts, so the ending does not matter. | User folds in AC#3. |
| A-5 | c is the legal call amount and w is the pot from `callOdds(view)` (capped on a short all-in call). r therefore equals the Required equity shown. | yes | Follows TASK-18.3 A-1. | n/a |

## Clarifications and decisions
No questions were asked. No ask items. A-1..A-5 were taken by autopilot.

## What was built
`bluffCheckTip` in `src/table/review.ts` changed in three ways:
- The "river call only" gate is lifted. The tip now shows on any river decision where chips are owed.
- It uses `findLastIndex` to find the last river bet/raise.
- The `action` parameter is gone, so there is one call site in `storedReviewEntries`.

The tip text, placement and markup are unchanged. A multi-bet river no longer returns null (the old exactly-one rule is removed).

Files:
- `src/table/review.ts` — the logic above.
- `tests/table/bluff-check.test.ts` — the unlocked TASK-18.3 unit test, re-pinned. It still has 11 `expect(` calls. Fold/raise are now covered positively by the new acceptance tests.
- `tests/table/bluff-check-river.acceptance.test.ts` — new, SPEC-01..05 and 07.
- `tests/ui/review-bluff-check-river.acceptance.test.tsx` — new, SPEC-06.
- `docs/ui/review.md` — the bluff check section and table row.

Visible side effect: the existing scene REVIEW_BEN_BLUFF_FOLDED_TO (a river fold) now shows a tip. Example text: "Ben's $8 bet into $26 must make you fold 23.5% of the time (1 in 4). Calling $8 to win $34 pays if Ben is bluffing at least 19.0% of the time (1 in 5)."

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..05, 07 | Fold, raise and call tips, last bettor, raise-to arithmetic, c/w fixed | New acceptance tests plus judge holdout | PASS | Exact strings pinned; all 7 new tests fail on the base code |
| SPEC-06 | Rendering in Hand Review | New component test | PASS | Tip appears as the explanation's next sibling |
| SPEC-08 | Re-pin keeps strength | Unit test count | PASS | 11 `expect(` calls |
| SPEC-09, 11, 12 | Share equals Required equity, docs, other criteria | Judge | PASS | See judge/round-1.json |
| SPEC-10 | No other areas touched | `git diff --quiet main --` on hand-record, storage, workers, bots, playtest, ui, e2e, package.json, .github | PASS | exit 0 |

- `npm test`: 2319 passed, 77 skipped, 0 failed. Coverage 91.46% statements / 91.55% branches, thresholds hold.
- `npm run e2e`: 908 passed, 48 skipped, 0 failed.
- Real-app runs in Chromium and WebKit (cash fold, cash raise, Sit & Go fold): 6/6 journeys passed with axe clean, no overflow and no off-origin requests. Example: Sit & Go fold "Cal's 40 bet into 130 … 23.5% (1 in 4). Calling 40 to win 170 … 19.0% (1 in 5)".
- Extra judge cases, all correct: a multi-way caller between the raise and the user, a short all-in bet, a short all-in call, and Sit & Go levels 1 and 7.
- Gate build #1: PASS (280 lines, 5 files).
- Test integrity: PASS.
- Judge round 1: PASS, 12/12 items. No send-backs.
- Branch CI has not been run yet. The merge and main's CI come after this doc.
- DoD `--check-styles` playtest is N/A (no bot change).

## Review
Code review round 1: 0 findings. The reviewer had no Write tool in this run, so the orchestrator saved its JSON verbatim. Security review was skipped (pure text logic).

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
- `npx vitest run tests/table/bluff-check-river.acceptance.test.ts tests/ui/review-bluff-check-river.acceptance.test.tsx`
- `npm test`
- In the app, play to the river, fold or raise facing a bot's bet, then open Hand Review. The entry shows a "Bluff check" line after the explanation.

## Run metrics
Questions 0 · assumptions 5 (autopilot-accepted) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · sendbacks 0 · changed lines about 280 across 5 non-doit files (gate).

## Known limitations and follow-ups
- The tip appears only on river decisions that owe chips. Nothing else is open from this story.
- No follow-ups. With 18.4 done, the dream's m-6 stories are complete.

### Not tracked (infra, below the value bar)
None.

## Lessons for the factory (proposals — not applied)
- Scratch cleanup: the builder ran a broad `rm -f scratchpad/*.log` that deleted old temporary logs from earlier stories. These were outside the project, so nothing in the repo was affected. Proposal: tell builder agents to delete only the files they created, using task-specific names or a per-task subfolder, never a wildcard over the shared scratchpad.
- Reviewer tooling: the code reviewer had no Write tool, so the orchestrator saved its JSON. Proposal: give the reviewer a Write tool limited to `reviews/`, or document that the orchestrator saves the reviewer's output.
