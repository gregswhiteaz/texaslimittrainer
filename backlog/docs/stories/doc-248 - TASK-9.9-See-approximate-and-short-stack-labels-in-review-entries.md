---
id: doc-248
title: 'TASK-9.9: See approximate and short-stack labels in review entries'
type: other
created_date: '2026-11-30T18:24:00Z'
updated_date: '2026-11-30T18:24:00Z'
---
# TASK-9.9: See approximate and short-stack labels in review entries

Status: Done · Completed: 2026-11-30 · Epic: TASK-9 — Review the hand just played · Milestone: m-2 · Requirements: REQ-041 · Branch: doit/TASK-9.9

## What was asked
Each review entry should show the same trust signals the hint card already shows. These are the "approximate (based on 6-max / full ring)" label, shown at table sizes other than the reference sizes, and the short-stack note, shown for a short sit-and-go stack. Each goes on its own line, apart from the explanation. Labels follow TASK-7.16 and TASK-7.17, and the hint card (TASK-8.4) already shows them. Spec: doit/TASK-9.9/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1(a) | Layout copies the hint card (auto-accepted recommendation). The label is a 13px #c9ced6 line directly under "You: … · Advice: …", lower case as written. The note is its own paragraph (14px, #f2f3f5, weight 600) after the explanation and before the opponent list. | yes | Consistent with the hint the learner just saw. | Change the CSS and the placement in `ReviewPanel.tsx`. |
| A-1 | Labels are not added to the stored hand record. They are worked out from each decision's `PlayerView` when the review is built. The stored format is unchanged, so reviewing an old stored hand would need the labels rebuilt from the record. | yes | The panel is only built from the just-finished hand, which carries the views. No history-review screen exists. | Store the fields in `HandRecordDecision` and `decisionEntry`. |
| A-2 | The two new fields are optional and present only when set, not `string \| null`. | yes | Matches `Recommendation` and the hint card view. Existing `toEqual` checks stay valid. | Use `null` on every entry. |
| A-3 | The label follows the dealt-in seat count at the decision (`view.players.length`), not the configured table size. | yes | Names the chart the advice actually used and matches the hint. | Label from the configured size. |
| A-4 | New fixture `raiseThenFold(start)` finishes a hand with exactly two preflop user decisions, both chart advice, so there is no equity work. | yes | Two entries make "every entry" meaningful and keep the test fast enough for every push. | Use longer hands. |
| A-5 | Browser checks use four deterministic harness scenes (`five-seat-review`, `six-seat-review`, `eight-seat-review`, `short-stack-review`), not a random-seat real flow. | yes | The user's seat is random in the real app, so a real flow could be flaky. | Real flow with a stubbed seat. |

## Clarifications and decisions
- Q-1 (layout): auto-accepted option (a), the recommended one (see the table above). It is recorded as D-2.
- D-1: `storedReviewEntries` calls `approximateLabel(view.players.length)` and `shortStackNote(view)`. These are the same calls `recommend()` makes on the same view, so entry and hint cannot drift.
- Grade results already carry the label and note as separate fields, via the recommendation reference. Nothing under `src/advice` changed.

## What was built
- `src/table/review.ts`: `StoredReviewEntry` gains optional `approximateLabel` and `shortStackNote`, set from each decision's own view, only when present.
- `src/ui/table/ReviewPanel.tsx`: renders `<p data-part="approximate">` after the moves line and `<p data-part="short-stack">` after the explanation.
- `src/ui/styles.css`: styles for the two parts, using the hint card's colours and sizes.
- Tests and support:
  - `tests/support/table-scenarios.ts`: the `raiseThenFold` fixture.
  - `tests/ui/review-labels.acceptance.test.tsx` and `tests/table/review-labels.test.ts`.
  - `e2e/support/table-scenes.tsx` and `e2e/support/table-harness-bundle.ts`: four review scenes.
  - `e2e/review-labels.spec.ts`.
- No change to the hand record, grading, advice, engine or hint card. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC1 | Vitest acceptance: 5 players show 6-max, 8 players show full ring | pass | review-labels.acceptance.test.tsx |
| SPEC-02 | AC2 | Vitest acceptance: no label at 2, 6, 9, 10 | pass | same |
| SPEC-03 | AC3 | Vitest acceptance: SNG at 9 big bets shows the note, at 10 none | pass | same |
| SPEC-04 | AC1, AC3 | Vitest acceptance: each entry equals the hint's label and note | pass | same |
| SPEC-05/06 | AC1-3 | Unit: fields only when present; postflop note from its own view | pass | tests/table/review-labels.test.ts |
| SPEC-07/08 | AC1-3, layout | Playwright (Chromium and WebKit): labels shown, and fit at default and wide fonts at 1280×720 | pass | e2e/review-labels.spec.ts |
| SPEC-09 | DoD | lint, typecheck, npm test, related review e2e specs | pass | gates/build-1.json |
| SPEC-10 | DoD | Story doc published | pass | this doc |

- `npm test`: 444 files passed, 11 skipped; 1836 tests passed, 68 skipped; coverage thresholds held. Lint and typecheck clean.
- Playwright: 28 passed across the review specs, `sit-and-go-chips` and `hint-labels`. No existing test was edited.
- Judge round 1 (PASS, 10/10, no escalation), in the real built app:
  - 7 players: all 4 entries showed "approximate (based on 6-max)" under the You · Advice line, matching each hint.
  - 5 players: all 5 entries labelled 6-max.
  - 8 players: all 4 entries labelled full ring.
  - 6 players: no label and no note.
  - A sit-and-go with 5 dealt in at a 6-seat table showed the 6-max label, which confirms the label follows the dealt-in count (A-3).

## Review
One round. The code reviewer and the security reviewer raised no blocking findings. Security found no new trust boundary: the values come from in-app pure functions and render as escaped text.

### Non-blocking review notes (deliberately not fixed)
- MINOR (code, also judge J-1-02): SPEC-04 compares each entry with `recommend(view)` on the same view. It would not catch a label built from the configured table size instead of `view.players.length`, because every fixture deals in all seats. The judge checked the dealt-in behaviour directly, in the real app.
- NIT (code): the membership loop in the unit test skips undefined values. The exact-value assertions earlier in the same test already catch a regression.

## How to try it
- `npm run dev`, then New game, set Players to 7, play a hand with Hint on, and open the review. Each entry shows "approximate (based on 6-max)" under the You · Advice line.
- Tests: `npm test` and `npx playwright test e2e/review-labels.spec.ts`.

## Run metrics
Questions: 1 (auto-accepted) · assumptions logged: 5 (A-1 to A-5) · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · changed lines: 453 (budget 430; 9 files).

## Known limitations and follow-ups
- Reviewing an old stored hand would need the labels rebuilt from the record (A-1). No such screen exists today, so there is nothing to do yet.
- No phone-width (390 px) layout check, since REQ-060 starts at 1280×720.
- This completes the label work from TASK-7.16, TASK-7.17 and TASK-8.4.
- Follow-ups: none.

Not tracked (below the value bar):
- The MINOR above: no project test deals in fewer players than configured. The judge verified the behaviour directly.
- The NIT above.
- The line budget overran, 453 against 430. The gate passed anyway.

## Lessons for the factory (proposals — not applied)
- The line budget of 430 was overrun by 23 lines (5%) with no problem. Consider counting test and scene lines separately from product lines in the scope budget, or stating a tolerance.
