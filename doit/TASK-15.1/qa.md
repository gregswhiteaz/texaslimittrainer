# Q&A — TASK-15.1 (autopilot)

## Q-1 — Where does the panel's grade come from?
Options: (a) the advice worker's grade, surfaced per decision via an onDecisionGraded hook (Recommended: keeps REQ-055.6 / TASK-9.3 "no grading on the main thread"; one grading path); (b) a synchronous gradeView on the main thread at the click.
**Answer: auto-accepted (recommended)**: (a), the worker grade via a per-decision hook.

## Q-2 — Panel size and colours
Options: (a) a 120 × 120 px panel, 20 px radius, #000000 background, 72 px SVG check in #34c759 at stroke 3/24, no animation (Recommended); (b) 96 or 160 px, another green, a filled glyph.
**Answer: auto-accepted (recommended)**: (a). Listed for the user's review, since it's user-visible.

## Detective notes
- The writer's assume items A-1..A-8 are accepted as recorded.
- DoD#1 names `npm run test:slow`, but the 200-hand check lives in `npm run e2e:slow` (e2e/rapid-pace.spec.ts). Run that one. This is the same check under the correct command, not a scope change.
