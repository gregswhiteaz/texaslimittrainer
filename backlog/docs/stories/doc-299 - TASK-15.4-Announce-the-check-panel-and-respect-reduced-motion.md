---
id: doc-299
title: 'TASK-15.4: Announce the check panel and respect reduced motion'
type: other
created_date: '2026-12-13T01:13:00Z'
updated_date: '2026-12-13T01:13:00Z'
---
# TASK-15.4: Announce the check panel and respect reduced motion

Status: Done · Completed: 2026-12-12 · Epic: TASK-15 · Milestone: m-4 · Requirements: REQ-103.6, REQ-103.7 · Branch: doit/TASK-15.4

## What was asked
The green check panel from TASK-15.1 is `aria-hidden`, so screen-reader users got no feedback after a Correct fold. The story adds a polite announcement ("Correct fold") while the panel shows, and pins that the panel has no fade or scale animation under OS reduce-motion. Spec: doit/TASK-15.4/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The live region is always mounted; only its text changes ('' -> Correct fold -> ''). | yes | Screen readers reliably announce changes in an existing region, not one inserted with its text. | Mount the region with the panel. |
| A-2 | Text clears when the panel hides (1000 ms). | yes | One `check.visible` flag drives both. | Keep text until next hand. |
| A-3 | `aria-live="polite"` only, no `role`/`aria-atomic` (D-2: `role="status"` would break existing strict locators). | yes | Matches the hint card. | Add `role="status"`. |
| A-4 | AC#2 is met by the existing no-animation markup plus a `prefers-reduced-motion` CSS guard (`animation: none; transition: none` on `.check-panel`). No JS hook. | yes | The panel has no animation today. | Test only, no CSS. |
| A-5 | The journey reuses TASK-15.1's pinned words `[664, 1, 2, 3]`. | yes | Known-good seed. | Search new words. |
| A-6 | "No animation" is asserted via computed styles and `getAnimations()` at first appearance and 950 ms, and the panel is gone from the DOM at 1000-1050 ms. | yes | Works in both engines. | Screenshot diffing. |
| A-7 | Axe check is one `checkState` call in the new journey; the a11y sweep is not edited. | yes | The state needs a seeded fold. | Add to the sweep. |

## Clarifications and decisions
No questions asked. D-2: `aria-live="polite"` without `role="status"`.

## What was built
- `src/ui/table/Table.tsx`: `Table` renders `<div class="visually-hidden check-announcement" aria-live="polite">` after `TableView`. It reads `Correct fold` while `check.visible`. `CheckPanel` and `TableView` are unchanged.
- `src/ui/styles.css`: reduce-motion guard on `.check-panel`.
- `tests/ui/check-panel-announce.acceptance.test.tsx` (new): 2 Vitest tests, including the 999/1000 ms boundary.
- `e2e/check-panel-a11y.spec.ts` (new): Playwright journey under emulated reduce-motion, Chromium and WebKit, plus axe.
- `docs/ui/review.md`: one paragraph on the announcement and guard.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..02 | REQ-103.6 | Vitest component tests | PASS | judge round 1 |
| SPEC-03..05 | REQ-103.6/.7, axe | Playwright, Chromium and WebKit | PASS | judge round 1 |
| SPEC-06 | gates | npm test, e2e, lint, typecheck, format | PASS | gates/fix-2.json |

- `npm test`: 2093 tests passed, 69 skipped. `npm run e2e`: 897 passed, 47 skipped, 0 failed. No visual baseline changed.
- Branch CI 49049047890 and Visual 49049047909 are green at 71f59c4c.
- Judge round 1: PASS on all 6 items.

## Review
Code review round 1: no blockers. Security review skipped.

### Non-blocking review notes (deliberately not fixed)
- NIT: `CHECK_ANNOUNCEMENT` is exported from `Table.tsx` but only used there. Tests use the literal. Harmless.

## How to try it
`npx vitest run tests/ui/check-panel` and `npm run e2e -- e2e/check-panel-a11y.spec.ts`.

## Run metrics
Questions 0 · assumptions 7 · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines 337.

## Known limitations and follow-ups
- Announcement was verified by DOM and axe only. No real screen reader was used.
- Pausing the panel timer from Settings stays with TASK-15.5.
- No new follow-ups.

## Lessons for the factory (proposals — not applied)
None. The run had no send-backs.
