---
id: doc-222
title: 'TASK-3.28: Read the showdown result on the felt without cramped wrapping'
type: other
created_date: '2026-11-29T15:11:00Z'
updated_date: '2026-11-29T15:11:00Z'
---
# TASK-3.28: Read the showdown result on the felt without cramped wrapping

Status: Done · Completed: 2026-11-29 · Epic: TASK-3 — Play hands at the table · Milestone: m-2 · Requirements: n/a (follow-up of TASK-3.16 judge J-1-01, doc-219) · Branch: doit/TASK-3.28

## What was asked
The showdown result on the felt (a band at most 412 px wide) squeezed its columns. "Pair of kings" broke one word per line and "You win $188" wrapped onto 2-3 lines.
- AC#1: with one winner and a shown hand at 1280x720 in Chromium and WebKit, each hand name and each win line is on a single line.
- AC#2: a side-pot result (Pot winners, Winners, Shown hands) with Deal next hand stays on the felt, clear of every seat and the board, with no scroll.

Spec: doit/TASK-3.28/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (autopilot) | The result band always stacks, single pot included: "Hand over" on its own row, then one two-line row per winner or shown hand. This reverses TASK-3.26 A-1 (stack only with side pots). One TASK-3.26 locked test is reworded: `a single-pot result stays on one row` became `a single-pot result puts Hand over above the Winners list`. | yes | Keeping "Hand over" beside the lists leaves about 288 px, and the worst row needs about 295 px in Verdana, so it fails on Linux fonts. | Restore the `:has(Pot winners)` rule and the old test. |
| A-1 | The longest strings the band must hold are "Quin wins $15,000", "Quin shows" and "Full house, sevens over threes". | yes | Bot names are at most 4 characters. The biggest pot is 10 × 1,500 chips. The longest hand name is a full house with two 6-letter plurals. | Test only real scenes. |
| A-2 | "Holds on Linux" is proven by geometry under forced wide fonts: default, Verdana/DejaVu Sans, and Courier New/DejaVu Sans Mono. | yes | Linux system-ui is wider than macOS, so forced fonts make macOS runs fail the way Linux would. | Linux screenshot baselines (the Visual workflow). |
| A-3 | The Pot winners rows keep their TASK-3.26 layout. A 3-way split line may still wrap there. | yes | AC#1 is a single pot. A `nowrap` there could overflow 412 px (about 480 px needed). | Make that row two lines too. |
| A-4 | Up to 5 rows must fit (32 px each, 4 px gaps, band bottom about 462 against the user seat top at y 470). 6 rows are not handled. | yes | Matches every existing scene. | Two shown hands per row. |

## Clarifications and decisions
- Q-1 was auto-accepted under autopilot (see qa.md). It is the always-stacked band and the one locked-test edit above. The orchestrator unlocked `e2e/side-pot-result.spec.ts` under its owner TASK-3.26.
- D-1: the band is always a column. Each Winners or Shown item is a 2-column grid. The text column has two `nowrap` lines (the win or show line over the hand name) and the cards span both lines. The `·` separator is hidden visually. It stays in `textContent` and is `aria-hidden`.
- D-2: CSS only, with no markup or view-model change.

## What was built
- `src/ui/styles.css`:
  - `.hand-result` is now a column with a 4 px gap. The title has a 16 px line height.
  - The `:has(> ul[aria-label='Pot winners'])` rule is removed.
  - The Winners and Shown hands lists are columns whose items are grids with fixed 16 px line heights, so the height does not depend on the font.
  - Pot winners rules are unchanged. The 412 px cap is kept.
- `e2e/result-lines.spec.ts` (new): SPEC-01..03, each run in Chromium and WebKit under three fonts.
- `e2e/side-pot-result.spec.ts`: one test renamed and one assertion replaced (SPEC-04).
- `Table.tsx` and `hand-result.ts` are untouched.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | `result-lines.spec.ts`: hand names and win lines on one line, in 3 scenes × 3 fonts | PASS | Failed on the old CSS ("Ben wins $16" took 3 lines). Passes in both browsers. |
| SPEC-02 | AC#1 | Worst-case strings ("Quin wins $15,000", "Full house, sevens over threes") still fit | PASS | Failed on the old CSS ("Quin wins $15,000" took 3 lines). Passes in both browsers. |
| SPEC-03 | AC#2 | Side-pot and split results with Deal next hand stay on the felt, no scroll | PASS | Passes in both browsers, all fonts. |
| SPEC-04 | AC#1 | Single-pot test: Hand over above Winners | PASS | The old test failed on the new CSS as expected, then the reworded test passed. |
| SPEC-05 | AC#1, AC#2 | lint, typecheck, unit and e2e. Locked files byte-identical to main. | PASS | `npm test` 1678 passed, 62 skipped. Full e2e 519 passed, 21 skipped. |

- Gates: build run 1 FAIL, run 2 PASS. Run 1 failed on an unrelated 60 s timeout in `tests/engine/bet-cap.acceptance.test.ts` (it ran while the full e2e was loading the machine) and on the scratch screenshots. Branch CI is green on f3eeaab4 (runs 46274542480 and 46274542502).
- Judge round 1: PASS, 5/5 items, integrity PASS. It played live 10-player hands to showdown in Chromium and WebKit, with the default font and Verdana. Every win line and hand name stayed on one line.

## Review
Round 1: no blocking findings. The security reviewer had no findings.

### Non-blocking review notes (deliberately not fixed)
- NIT: `src/ui/styles.css:1134` repeats `min-height: 32px`, which the general `.hand-result li` rule already sets. The spec lists the value.
- NIT: `e2e/result-lines.spec.ts:99` `expectOneLineEach` only asserts at least one part. It does not pin the expected part count per scene. The exact Winners text and the Shown hands count in SPEC-03 cover most of this.
- Judge J-1-03 (LOW): scope was 226 lines against a budget of 220 (gate counted 238 including the test files).

## How to try it
- `npx playwright test e2e/result-lines.spec.ts e2e/side-pot-result.spec.ts e2e/branded-table.spec.ts`
- `npm run dev`, start a 10-player game, and play to a showdown. The felt shows "Hand over", then one row per winner or shown hand.

## Run metrics
Questions asked: 0 (Q-1 auto-accepted) · assumptions logged: 4 plus Q-1 · review rounds: 1 · judge rounds: 1 · gate runs: 2 (1 fail, 1 pass) · escalations: 0 · changed lines: 238 per gate (judge counted 226) against a budget of 220.

## Known limitations and follow-ups
- [trainer] TASK-3.29 (already created, "Keep big showdown results on the felt and off the seats at 10-seat tables") owns two judge findings:
  - J-1-01: at 10 seats a Pot winners result overlaps the lower side seats. This also happens on main's CSS.
  - J-1-02: with 6 or more rows the band overlaps the user seat, and at 8-9 rows it overflows the felt. This was reached in 0.74% of all-Calling-station 10-seat hands.
- A 3-way split Pot winners line can still wrap (A-3). It is not a real failure and is not tracked.
- Not tracked (infra, below the value bar): none.

## Lessons for the factory (proposals — not applied)
- The spec stage committed 38 scratch screenshots to the repo root (commit 076fd0b5). The build commit deleted them, but they remain in branch history. The first gate run also counted them as changed lines. Proposal: spec probes must write scratch output outside the repo (the scratchpad or a temp directory), and the spec stage should check `git status` for stray files before committing.
- The first gate run failed on a timeout because the builder ran the full e2e at the same time as the gate. Proposal: don't run the full e2e while the gate runs.
