---
id: doc-313
title: >-
  TASK-18.1: Bluff label for a bot's missed draw bet on the river and shown at
  showdown
type: other
created_date: '2026-12-15T07:17:00Z'
updated_date: '2026-12-15T07:17:00Z'
---
# TASK-18.1: Bluff label for a bot's missed draw bet on the river and shown at showdown

Status: Done (pending finalization) · Completed: 2026-12-15 · Epic: TASK-18 — Review the hand · Milestone: m-5 (Visible slice) · Requirements: REQ-115 (REQ-115.1, .3, .5, .6, .7) · Branch: doit/TASK-18.1

This story completes milestone m-5 (Visible slice) of the bot-bluffing dream.

## What was asked
As a player, I want the Hand Review to name a bot's missed-draw river bluff when that bot's cards are shown, so I learn that bots really bluff. When a hand reaches showdown and a shown bot bet or raised the river with a Draw-class hand that did not complete, the review shows one line directly below "Shown at showdown":
- "<Name> bluffed the river with a missed flush draw."
- "<Name> bluffed the river with a missed straight draw."
- "<Name> bluffed the river with a missed flush and straight draw."

No label for the user, folded or mucked hands, value bets (Pair or Strong), or a river that was only checked or called. The label must not depend on bot style or harness record. Seven ACs. Spec: doit/TASK-18.1/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Seat order" (REQ-115.6) is ascending seat number, not showdown order. | yes | AC#7 puts seat 2 before seat 5; seat number never depends on the button. | Sort clockwise from the button or use showdown order in `bluffLabels`. |
| A-2 | Each label is a `<p class="review-bluff" data-review-bluff="<seat>">` with only the text: no list, no extra accessible name, no `aria-live`. | yes | Plain text a screen reader reads, with no new wording. | Wrap in a `<ul>` with an aria-label in `ReviewPanel.tsx`. |
| A-3 | `.review-bluff` copies the shown list's look (14px, #a7aeb8, margin 0). | yes | Groups the label with the hands it explains; the colour already passes axe. | Edit the `.review-bluff` rule in `src/ui/styles.css`. |
| A-4 | "Bet or raised on the river" means at least one river `bet` or `raise` in `hand.actions`; a river call or check never counts. | yes | Public actions are the only allowed source (REQ-115.1). | Widen the condition in `bluffLabels`. |
| A-5 | The scripted e2e scene `REVIEW_BEN_BLUFFS`: Ben (seat 2) Q♥ 9♥, user A♥ K♠, board K♥ 7♥ 2♣ 4♦ J♠, Ben bets the river, the user calls and wins with a pair of kings. | yes | Mirrors the existing `REVIEW_FOUR` move line, so every move is legal. | Swap the deck in `tests/support/table-scenarios.ts`. |

Note: `state.json` records `assumptions: 0`; A-1..A-5 live in the spec's Assumptions table.

## Clarifications and decisions
Both questions were auto-accepted under autopilot (recommended option); no user was asked.
- Q-1: A river bet where the bot's seven cards already make a straight or flush (board-made) is not labelled, even though the range model calls it Draw. Only a draw that truly missed (no straight, no flush in seven cards) is labelled (D-3).
- Q-2: Register the bluff-label state in the locked shared a11y sweep with one added test calling `checkState(page, 'table:review-bluff-label', 'real')`. The file `e2e/a11y-sweep.spec.ts` is owned by TASK-13.11; the change is additive only and was unlocked by the orchestrator.

## What was built
- `src/advice/ranges.ts`: exported `MissedDraw` type and `missedDrawKind(hole, board)`. It returns the draw kind for a Draw-class hand on a 5-card board that missed, else null. It reuses `classifyCombo`, `hasFlushDraw`, `hasOpenEnder`, `hasStraight`.
- `src/table/review.ts`: `BluffLabel` type and pure `bluffLabels(hand)`. It reads only shown cards, the board, river bet/raise actions and seat names. Its input type excludes style and botId, and it imports nothing from `bots/` or `playtest/`. It skips the user's seat, and a bot missing from the shown list (folded or mucked) gets no label. Results come in seat order.
- `src/ui/table/ReviewPanel.tsx`: optional `bluffs` prop, rendered as one `<p class="review-bluff">` per label directly after the shown list.
- `src/ui/table/Table.tsx`: `reviewHeader` also returns `bluffs`.
- `src/ui/styles.css`: `.review-bluff` rule.
- Test support: scenes `REVIEW_BEN_BLUFFS`, `REVIEW_BEN_BLUFF_FOLDED_TO`, `REVIEW_USER_BLUFFS` (`tests/support/table-scenarios.ts`); e2e scene `'review-bluff'` (`e2e/support/table-scenes.tsx`, `table-harness-bundle.ts`).
- `docs/ui/review.md`: new "Bluff labels (TASK-18.1)" section.
- Nothing stored; no changes to `src/bots`, `src/playtest`, `src/storage`, `hand-record.ts`, `session.ts`, `package.json` or `.github` (checked by SPEC-14). No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | `tests/table/bluff-labels.acceptance.test.ts` | PASS | exact "Ben bluffed the river with a missed flush draw." |
| SPEC-02 | AC#2 | same file | PASS | exact straight and flush-and-straight texts; judge holdouts incl. raise at seat 9 |
| SPEC-03 | Q-1, draw kinds | unit test in `tests/advice/ranges.test.ts` | PASS | board-made straight/flush, gutshot, pair, 4-card board all null |
| SPEC-04 | AC#3, AC#4 | acceptance test | PASS | Pair/Strong and mucked bettor give none |
| SPEC-05 | AC#4 | acceptance test | PASS | folded-to hand and shown null give none |
| SPEC-06 | AC#5 | acceptance test | PASS | user's missed-draw bet gives none |
| SPEC-07 | AC#6 | acceptance test | PASS | style/botId changed, same labels; source has no banned tokens |
| SPEC-08, 09 | AC#7 | `tests/ui/review-bluff.acceptance.test.tsx` | PASS | two `<p>` in seat order directly below the shown list; once in Table |
| SPEC-10 | AC#1, 7 | `e2e/review-bluff.spec.ts` (journey `review-bluff`) | PASS | Chromium and WebKit; no overflow, no outside requests |
| SPEC-11 | Q-2 | `a11y-sweep.spec.ts` "Hand Review with a bluff label" | PASS | axe clean, both browsers |
| SPEC-12 | docs | `docs/ui/review.md` | PASS | judge read it |
| SPEC-13..15 | suites | npm test, e2e, test:slow | PASS | see below |

- `npm test`: 2162 passed, 69 skipped (547 files, 12 skipped); lint and typecheck clean.
- `npm run e2e`: 904 passed, 48 skipped, 0 failed.
- `npm run test:slow`: 133 passed, 1 failed, only `check-styles-three-seats` (62.1 > 65), already owned by TASK-16.7 and untouched.
- Judge round 1: PASS, all 15 items. It ran its own browser check of the `review-bluff` scene in Chromium and WebKit with screenshots: the line sits directly below "Ben showed [Q♥ 9♥] · King high", is 14px, plain `<p>`, appears once, and other review scenes show no line. Integrity check clean; one LOW note (J-1-01): CI and publishing of this doc happen at finalization.
- Gates: 5 runs (build 1-2, fix 3-5). The first full gate failed on playtest timeouts only because it overlapped a full e2e run (CPU contention); an isolated re-run passed.

## Review
Round 1 (code; security skipped, no input, storage or network surface): 0 blocking, 1 MINOR, 1 NIT. Round 2: no findings.
- MINOR (fixed in round 2): no test had a shown missed-draw bot that only checked or called the river, so removing the river bet check would still pass. The orchestrator unlocked `tests/table/bluff-labels.acceptance.test.ts` for strengthening only. Added "a missed draw that only checked or called the river gets no label" with a positive control. Mutation check: removing `if (!betRiver) continue;` makes the new case fail; source restored.

### Non-blocking review notes (deliberately not fixed)
- NIT: the five-of-a-suit count is inline in `missedDrawKind`. No made-flush helper exists in `ranges.ts` (only an inline `madeFlush` flag inside the outs function), so there was nothing to reuse; left as is.
- Judge LOW J-1-01: CI green and doc publish are confirmed at finalization.

## How to try it
- `npm test`, `npm run e2e -- e2e/review-bluff.spec.ts e2e/a11y-sweep.spec.ts`.
- In the app, finish a hand to showdown where a bot bluffs the river with a missed draw and open the Hand Review.

## Run metrics
Questions asked: 0 (2 auto-accepted) · assumptions logged: 5 · review rounds: 2 · judge rounds: 1 · gate runs: 5 · escalations: 0 · sendbacks: 0 · changed lines (src, tests, e2e, docs): 504 insertions, 5 deletions across 14 files.

## Known limitations and follow-ups
- Only river bluffs with a missed draw are labelled. Air bluffs and flop/turn semi-bluffs naming the latest street are already owned by TASK-18.2 (no new task).
- Failing `check-styles-three-seats` is already owned by TASK-16.7 (no new task).
- Not tracked (infra, below the value bar): the gate run that overlapped a full e2e run and timed out playtests. It was a one-off self-inflicted overlap and the isolated re-run passed.

## Lessons for the factory (proposals — not applied)
- Spec review should require a "negative condition" test for every clause of a rule (here the river bet requirement), so the gap is caught before build rather than as a round-1 MINOR.
- The build agent should not run a full e2e and the gate at the same time; the overlap caused spurious playtest timeouts and one wasted gate run.
- `state.json` `assumptions` stayed 0 while the spec listed five; the counter should be updated from the spec table.
