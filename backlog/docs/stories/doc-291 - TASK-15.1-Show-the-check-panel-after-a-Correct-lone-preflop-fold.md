---
id: doc-291
title: 'TASK-15.1: Show the check panel after a Correct lone preflop fold'
type: other
created_date: '2026-12-12T18:36:00Z'
updated_date: '2026-12-12T18:36:00Z'
---
# TASK-15.1: Show the check panel after a Correct lone preflop fold

Status: Done · Completed: 2026-12-12 · Epic: TASK-15 — Fold preflop and get feedback · Milestone: m-3 · Requirements: REQ-103, REQ-105 · Branch: doit/TASK-15.1

## What was asked
When the user folds preflop as their first and only decision and the fold is graded Correct, show a green check on a black, rounded, square panel centred over the table. It appears at the moment of the fold (before the bots finish the hand), within 100 ms, and stays 1.0 s (+/-0.1 s). The next hand is never dealt while it is visible, and the 1.5 s auto-deal is otherwise unchanged. The panel never takes focus and never blocks clicks or taps. Other patterns (call-then-fold, raise, postflop fold, wrong fold) show nothing. The 200-hand Rapid throughput check must still pass. Spec: doit/TASK-15.1/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "The table" the panel is centred over is the felt oval (`.table-felt`, now `position: relative`). | yes | `.table-ring` padding is uneven (centre 10 px off), and the Table section also holds the hint card and action row. | Centre over `.table-ring` or the Table section. |
| A-2 | The 1.0 s starts when the worker's grade reaches the Table (a few ms after the click), not at the click. | yes | The panel can only show once the grade is known; the gap is one worker round trip, far inside +/-0.1 s. | Start the timer at the click and shorten it by the wait. |
| A-3 | "Within 100 ms" is checked under a paused page clock (visible with 0 ms of fake time advanced after the worker reply). No wall-clock bound in CI. | yes | Wall-clock timing checks must stay opt-in. | Add a real-time check in `e2e:slow`. |
| A-4 | "Click or tap" is checked with a mouse click on a probe button inserted under the panel, plus computed `pointer-events: none`. No touch emulation. | yes | `pointer-events: none` applies to taps the same way; the projects are desktop. | Use a `hasTouch` context. |
| A-5 | DoD#1 names `npm run test:slow`, but the 200-hand check is under `npm run e2e:slow`; that existing check was run unchanged. | yes | Same check under the right command, not a scope change. | n/a |
| A-6 | The axe check of the panel runs in the new journey via `checkState(page, 'table:check-panel', 'paused')`. The locked `a11y-sweep.spec.ts` is not edited. | yes | Reaching a Correct lone fold there would reorder a locked journey. | Add a state to the sweep (locked edit). |
| A-7 | A grade resolving for a hand other than the one shown is ignored; a rejected grade shows no panel (the existing save-failed path reports it). | yes | Stale replies must not flash on a new hand. | Remove the guard. |
| A-8 | Seeded hands use replay words `[664, 1, 2, 3]`: hand 1 is 7s 2d, hand 2 is 3c 8s, hand 3 is 8h Ac, all Correct folds. SPEC-02 pins this. | yes | Gives a click hand, a key hand, and bots that keep playing after the fold. | Search other words. |

## Clarifications and decisions
Both questions were auto-accepted (autopilot, recommended option); none went to the user.
- Q-1 Source of the grade: the advice worker's grade, surfaced per decision through an `onDecisionGraded` hook. This keeps one grading path and no grading on the main thread (REQ-055.6 / TASK-9.3). The alternative was a synchronous `gradeView` at the click.
- Q-2 Panel size and colours (user-visible, please review): 120 x 120 px, 20 px radius, #000000 background, 72 px SVG check in #34c759 (stroke 3/24), no animation. The alternatives were 96 or 160 px, another green, or a filled glyph.
- Detective note: DoD#1's `test:slow` was corrected to `e2e:slow` (A-5).

## What was built
Each user decision was already graded by the advice worker at decision time, but the Table only saw grades at hand end. Now the grade is surfaced as it resolves.
- `src/table/check-panel.ts` (new): `showsCheckPanel` (rule: index 0 and a Correct worker grade, a lone preflop fold) and `CHECK_PANEL_MS`.
- `src/table/decision-grades.ts`: `requestNewGrades` takes an `onGraded` hook. It fires once per new grade with its index, never for retries, and rejections are handled.
- `src/ui/table/useTableSession.ts`: new `onDecisionGraded` session option, fed through a ref.
- `src/ui/table/useCheckPanel.ts` (new): 1.0 s show/hide timer hook with cleanup.
- `src/ui/table/CheckPanel.tsx` (new): `aria-hidden`, unfocusable markup, absent unless shown.
- `src/ui/table/Table.tsx`: wiring, with a hand-number guard (A-7). The panel is a child of the felt.
- `src/ui/styles.css`: felt-relative centring and `pointer-events: none`.
- `docs/ui/review.md`: new "Check panel" section.
- Nothing changes in the engine, bots, advice, stats or storage. The auto-deal is untouched, so the panel adds no wait.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01, 07-11 | AC#1-3, 7, 8, 4, 5; DoD#5, 6 | e2e journey `e2e/check-panel.spec.ts` (Chromium + WebKit) | Pass | Panel shows at the fold, 1 s, no deal delay, non-blocking, axe clean |
| SPEC-02 | AC#1 | `tests/table/check-panel.acceptance.test.ts` pinned words | Pass | 7-2o and two more Correct folds |
| SPEC-03 | AC#6 | same file, other patterns | Pass | call-then-fold, flop fold, raise, wrong fold show nothing |
| SPEC-04 | AC#1, 6 | `tests/table/decision-grades.test.ts` | Pass | `onGraded` once per grade, never on retry |
| SPEC-05, 06 | AC#3, 4, 7 | `tests/ui/check-panel.acceptance.test.tsx` | Pass | shows at once, hides 1000 ms after last show; aria-hidden and unfocusable |
| SPEC-12 | DoD#1, 7 | `npm run e2e:slow -- --project=chromium -g "200 rapid hands"` | Pass | 1 passed in 6.2 min (about 1,900 hands/h) |
| SPEC-13 | DoD#2-4, 8 | lint, typecheck, `npm test`, `npm run e2e`, no diff in engine/bots/advice/stats/storage | Pass | `npm test` 2057 passed, 69 skipped; e2e 871 passed, 47 skipped |
| SPEC-14 | DoD#9 | `grep "Check panel" docs/ui/review.md`, doc list | Pass | section present |
- Gate build-1: PASS (723 changed lines in 12 files). Judge round 1: PASS on all 14 SPEC items, with no failures or escalations.
- Locked acceptance tests: the two Vitest acceptance files and the e2e journey. Their hashes are in state.json.
- The build log noted that SPEC-03 hands (b) and (d) are not finished by their move strings, so the rule is evaluated over `table.userDecisions`. The decision patterns are the ones the spec names.

## Review
Code review round 1: no BLOCKER or MAJOR. Security review skipped (UI-only change: component, CSS, timer hook, in-memory callback; no storage, network, injection, dependencies or CI).

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/ui/table/Table.tsx:816`: the A-7 stale-hand guard (`handNumber === shownHand.current`) has no test. Removing it would pass every test. Suggested fix: a Table-level test that fires `onDecisionGraded` for an old hand and expects no panel.
- NIT `tests/table/check-panel.acceptance.test.ts:121`: SPEC-03 (b) and (d) are evaluated on `table.userDecisions`, not a finished hand. The rule reads only the index and the worker grade, so the test is not weakened. Accepted.

## How to try it
- `npm run dev`, start a new game (Rapid), and fold a weak hand such as 7-2 offsuit at the first turn. A green check on black appears over the felt for 1 s.
- `npx playwright test e2e/check-panel.spec.ts`; `npm test`; `npm run e2e:slow -- --project=chromium -g "200 rapid hands"`.

## Run metrics
Questions: 2, both auto-accepted · assumptions logged: 8 (A-1 to A-8; state.json counter shows 0) · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · sendbacks: 0 · changed lines: 723 (12 files).

## Known limitations and follow-ups
- [trainer] Add a Table-level test that an `onDecisionGraded` for an old hand number shows no panel (pins the A-7 guard). Owner: this is the only untested guard; it can go on TASK-15.1's follow-up AC or on TASK-15.3, which touches the same panel rule.
- Panel timing is measured from grade arrival, not the click (A-2), and touch is not emulated (A-4). Both are accepted trade-offs.
- Related stories already exist: TASK-15.3 (all modes, after a hint, Leave table), TASK-15.4 (announce and reduced motion), TASK-15.5 (pause while Settings is open).

### Not tracked (infra, below the value bar)
None.

## Lessons for the factory (proposals — not applied)
- The task's DoD named a command that does not exist for the check (`test:slow` versus `e2e:slow`). Proposal: have the spec writer verify DoD commands against `package.json` scripts when drafting tasks.
- state.json showed `questions: 0` and `assumptions: 0` although 2 questions and 8 assumptions were recorded. Proposal: have the orchestrator update those counters when it auto-accepts answers and when it records assumptions.
