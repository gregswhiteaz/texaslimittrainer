---
id: doc-246
title: 'TASK-8.4: See approximate and short-stack labels on the hint card'
type: other
created_date: '2026-11-30T16:52:00Z'
updated_date: '2026-11-30T16:52:00Z'
---
# TASK-8.4: See approximate and short-stack labels on the hint card

Status: Done · Completed: 2026-11-30 · Epic: TASK-8 — Ask for a hint · Milestone: m-2 · Requirements: REQ-041 (REQ-041.1, REQ-041.2) · Branch: doit/TASK-8.4

## What was asked
A learner opening Hint should see when the advice is approximate (table of 3, 4, 5, 7 players: "approximate (based on 6-max)"; 8 players: "approximate (based on full ring)"; 2, 6, 9, 10: nothing) and when a sit-and-go stack is short (under 10 big bets of the current level: exactly one short-stack sentence, kept apart from the explanation; at 10 big bets, none). The advice engine (TASK-7.16, 7.17) already produces both strings; this story only shows them. Spec: doit/TASK-8.4/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-2 (a) | Layout, auto-accepted as recommended. The label is a small muted line (13px, #c9ced6) directly under "Recommended: …", in lower case as written. The note is its own paragraph (14px, #f2f3f5, weight 600) after the explanation and before the opponent list. Parts are `hint-approximate` and `hint-short-stack`. | yes | Keeps the qualifier next to the action it qualifies, and keeps the note apart from the explanation (AC#4). | Move or restyle the two blocks in `src/ui/table/HintCard.tsx` and `src/ui/styles.css`. |
| A-1 | The label follows the dealt-in seat count of the decision (`view.players.length`), not the table size chosen at setup. A 9-player sit-and-go that shrinks to 7 players says "approximate (based on 6-max)". | yes | It names the chart the advice actually used. TASK-7.16 A-1 passed this question to this story. | Pass the configured size into `hintCard` and label from that. This would contradict the advice shown. |
| A-2 | The new `HintCardView` fields are optional and present only when set, not `string \| null`. | yes | Matches `Recommendation.shortStackNote`. Existing `HintCardView` literals and `toEqual` checks stay valid unedited. | Use `string \| null` on every card and edit those tests. |
| A-3 | The sit-and-go fixture plays level 1 (blinds 10/20, big bet 40). 9 big bets is 360 chips and 10 is 400, with the user at seat 5 to act preflop. | yes | "Big bets of the current level" is `view.stakes.bigBet`. | Use level 3 stakes. |
| A-4 | Fixtures for 2–10 seats deal a default cash table, and bots check or call until the user's first preflop decision. | yes | Deterministic, no equity work, cheap enough for every push. | Seeded TAG bots, which can fold the hand to the big blind. |
| A-5 | The browser checks at 6, 7 and 8 seats and the short-stack check use deterministic harness scenes. There is no random-seat loop. | yes | The user's seat is random, so a real-flow loop could be flaky. | A real flow with a stubbed seat. |

## Clarifications and decisions
- Q-1 (placement and styling): auto-accepted option (a), recorded as D-2. Alternatives rejected: both lines under the "Hint" title, the label in the title, a pill-style tag.
- D-1: the card copies the label and note from the recommendation and never recomputes them. There is one source of truth.
- D-build-1 (deviation, accepted by the orchestrator): the spec text for SPEC-07 listed 390×844. The e2e layout check runs at 1280×720 only, with default and wide fonts. At 390×844 the existing table layout collapses before this story's lines are drawn (`.table-main` is 0 px, the hint card is 38 px). REQ-060 starts at 1280×720, and Playwright runs there. The judge accepted this (J-1-02).
- D-build-2 (deviation): the `sitAndGoUserAt` fixture gets `gameType: 'sit-and-go', level: 1`, matching `dealHand`. The spec's `createHand` call had no `gameType`, so the hand was cash and the note could never appear. A-3 still holds.

## What was built
`hintCard` copies the optional `approximateLabel` and `shortStackNote` from the recommendation. `HintCard` renders them as two `<p>` elements.
- `src/table/hint.ts`: `HintCardView` gains the two optional fields, copied only when present.
- `src/ui/table/HintCard.tsx`: renders `hint-approximate` under the action and `hint-short-stack` after the explanation.
- `src/ui/styles.css`: styles for both parts.
- `tests/support/table-scenarios.ts`: new `userTurnAt(players)` and `sitAndGoUserAt(bigBets)` fixtures.
- `tests/table/hint.test.ts`: one added case (SPEC-05).
- `tests/ui/hint-labels.acceptance.test.tsx`: new acceptance test (SPEC-01 to SPEC-04).
- `e2e/support/table-scenes.tsx` and `e2e/support/table-harness-bundle.ts`: scenes `six-seat-hint`, `seven-seat-hint`, `eight-seat-hint`, `short-stack-hint`.
- `e2e/hint-labels.spec.ts`: Playwright spec (SPEC-06, SPEC-07).

No new dependencies. About 410 changed lines (gate count).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 to SPEC-04 | Label at sizes 2–10, short-stack note at 9 and 10 big bets | Vitest acceptance test (locked, 23 asserts) | Pass | tests/ui/hint-labels.acceptance.test.tsx |
| SPEC-05 | `hintCard` copies the fields only when present | Unit test in tests/table/hint.test.ts | Pass | gates/build-1.json |
| SPEC-06 | Label in the browser at 6, 7, 8 seats, and the short-stack note | Playwright, deterministic scenes (locked, 19 asserts) | Pass | e2e/hint-labels.spec.ts |
| SPEC-07 | Layout, axe, overflow with wide fonts | Playwright at 1280×720 only (D-build-1) | Pass | e2e/hint-labels.spec.ts |
| SPEC-08, SPEC-09 | Existing hint behaviour unchanged, scope | Existing suites and review rubric | Pass | reviews/round-1/code.json |

- Build gate (run 1): PASS. `npm test` exited 0, with lint and typecheck clean.
- Judge round 1: `npm test` gave 441 files and 1827 tests passed (68 skipped), with coverage at 90.74% statements and 91.87% branches. Playwright (`hint-labels`, `hint`, `table.visual`) gave 14 passed in Chromium and WebKit.
- Judge real-app run: the built app, 24 runs (2 per case, Chromium and WebKit).
  - Cash 3 and 7 players and a 7-player sit-and-go showed "approximate (based on 6-max)" directly under "Recommended".
  - Cash 8 players showed "approximate (based on full ring)".
  - Cash 6 and 9 players showed no label.
  - No real-flow run showed a short-stack note, as expected at 1,500 starting chips.
  - The short-stack note was checked through the deterministic scene: bold after the explanation, before the opponent list, computed styles 14px/600/#f2f3f5 (label 13px/#c9ced6).
  - A seeded-resume short-stack real flow was not attempted.
- Verdict: PASS (round 1), 9 of 9 items. All ACs and DoD items checked, with none unproven.

## Review
One round. Security: no findings (engine strings rendered as React text, no new trust boundary). Code: no blocking findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR (J-1-03): no product test asserts the D-2 line order. Swapping the two blocks in `HintCard.tsx` would keep all tests green. The judge checked the order three ways, and no SPEC line requires it.
- NIT: SPEC-07 runs at 1280×720 only (see D-build-1), and the loop calls `setViewportSize` on every iteration with the same value.

## How to try it
- `npm test`
- `npx playwright test e2e/hint-labels.spec.ts`
- `npm run build && npm run preview -- --port 4173`, then New game, set Players to 7 (or 8), Start game, and press Hint at the first decision.

## Run metrics
Questions asked: 1 (Q-1, auto-accepted) · assumptions logged: 5 (A-1 to A-5) · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · sendbacks: 0 · changed lines: about 410.

## Known limitations and follow-ups
- Known limitation: the existing table layout collapses at phone width (390 px). REQ-060 does not require it, so this story was not extended to cover it.
- Owned elsewhere: TASK-9.9 owns showing both labels in review entries.
- Not tracked (below the value bar): the line-order test gap (MINOR J-1-03) and the repeated `setViewportSize` (NIT).

## Lessons for the factory (proposals — not applied)
- The spec asked for a 390×844 check without confirming that the existing layout works there. Proposal: when a spec item names a viewport, the spec author should confirm that the base layout renders at it, or cite the REQ that sets the minimum width. This would have avoided D-build-1.
- The spec's fixture call omitted `gameType`, so the sit-and-go fixture dealt a cash hand (D-build-2). Proposal: when a fixture exists to exercise a mode, the spec should show the mode flag explicitly.
