---
id: doc-297
title: >-
  TASK-15.3: Apply the check panel rule in every mode, after a hint and on Leave
  table
type: other
created_date: '2026-12-12T23:54:00Z'
updated_date: '2026-12-12T23:54:00Z'
---
# TASK-15.3: Apply the check panel rule in every mode, after a hint and on Leave table

Status: Done · Completed: 2026-12-12 · Epic: TASK-15 · Milestone: m-4 · Requirements: REQ-103 (.8, .9, .10) · Branch: doit/TASK-15.3

## What was asked
Prove the 1.0 s green check panel (built in TASK-15.1) holds in a cash game and a Sit & Go, at Rapid and Realistic speed, after the user viewed a hint, and that a fold forced by Leave table shows no panel. Also pin the stale-hand guard in `Table.tsx` with a test. Spec: doit/TASK-15.3/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Reuse TASK-15.1's pinned words `[664, 1, 2, 3]` and default seating in all four cases | yes | Known-good, no search cost | Search fresh words per case |
| A-2 | The 1.0 s (+/-0.1 s) is measured under the paused page clock (visible at 950 ms, gone by 1050 ms); no wall-clock check | yes | Keeps timing checks out of every CI push | Add a real-time check to `e2e:slow` |
| A-3 | Hint and Leave-table hands run in every case, not one | yes | Cheap under fake time | Run only in cash Rapid |
| A-4 | "Viewed a hint" = Hint toggled and "Recommended: ..." showing before Fold | yes | How a user views a hint | Hide the hint before folding |
| A-5 | Stale-hand guard tested by mounting `Table` with `useTableSession` mocked via `vi.mock` | yes | Real flow cannot produce a stale grade | Extract the guard to a pure function |
| A-6 | "No panel" after Leave table is checked from Confirm until the Session report heading shows | yes | Covers the whole forced fold | Stop at the hand result |
| A-7 | One axe check (Sit & Go Realistic case) is enough | yes | No new screen | Axe in every case |

## Clarifications and decisions
No questions asked (autopilot). The research found all four behaviours already hold in the code, so the story is tests plus one docs paragraph.

## What was built
No production code change (`src/` untouched; no dependency or `package.json` change).
- `e2e/check-panel-modes.spec.ts` — parameterised journey (cash/Sit & Go x Rapid/Realistic, Chromium and WebKit): hand 1 panel at once and 1.0 s, hand 2 hint then Fold shows the panel, hand 3 Leave table shows none; axe in the Sit & Go Realistic case.
- `tests/table/check-panel-modes.acceptance.test.ts` — a hinted Correct lone fold is graded and shown the same as an unhinted one; a Leave-table fold requests no grade.
- `tests/ui/check-panel-stale.acceptance.test.tsx` — `Table` with a mocked session; a grade for a hand no longer on screen shows no panel.
- `docs/ui/review.md` — paragraph under "Check panel" on modes, speeds, hints, Leave table and the stale-hand guard.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..03, 07 | AC#1-3, axe | Playwright journey, 4 cases x 2 browsers | PASS | judge round 1 |
| SPEC-04, 05 | Hinted fold, Leave-table fold | Vitest acceptance | PASS | judge round 1 |
| SPEC-06 | AC#4 stale guard | Vitest component test; reviewer mutated the guard to `true` and the test failed | PASS | reviews/round-1/code.json |
| SPEC-08, 09 | Gates, docs | build gate, docs paragraph | PASS | gates/build-1.json |

- Build gate run 1: PASS (`npm test` and e2e), 400 changed lines in 4 files. Judge round 1: PASS on all 9 items, no unproven AC or DoD.

## Review
Code review round 1: no BLOCKER or MAJOR. Security review skipped (test and docs only).

### Non-blocking review notes (deliberately not fixed)
- NIT: the Leave-table no-panel check in `e2e/check-panel-modes.spec.ts:160` compares the `shownAt` length once, after the report heading shows. It is sound because the MutationObserver records a panel shown and hidden within the window. No fix needed.

## How to try it
`npm test`; `npm run e2e -- e2e/check-panel-modes.spec.ts`

## Run metrics
Questions 0 · assumptions logged 7 · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 400.

## Known limitations and follow-ups
None. Settings-pause of the panel timer stays with TASK-15.5 and live region / reduced motion with TASK-15.4.

## Lessons for the factory (proposals — not applied)
None; the run had no failures or send-backs.
