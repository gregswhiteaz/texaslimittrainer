---
id: TASK-3.28
title: Read the showdown result on the felt without cramped wrapping
status: Done
assignee:
  - '@claude'
created_date: '2026-11-29T12:23:00Z'
updated_date: '2026-11-29T15:11:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-2
dependencies:
  - TASK-3.16
references:
  - doc-219
documentation:
  - doc-222
parent_task_id: TASK-3
priority: medium
type: feature
ordinal: 281000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
TASK-3.16 moved the hand result onto the felt, in a band at most 412 px wide. The judge (J-1-01) found that in a showdown with a winner plus a shown hand, the band squeezes its columns in Chromium and WebKit. "Pair of kings" breaks one word per line, "You win $188" wraps onto 2-3 lines, and one WebKit result was 135 px tall. It still fits and clears the seats, but it reads poorly. One fix is to stack the Winners and Shown hands lists vertically inside the band. Holdout screenshots: ~/.claude/doit-holdout/limitholdem/TASK-3.16/e2e-result-*.png.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a showdown result with one winner and at least one shown hand at 1280x720 in Chromium and WebKit, When it is shown on the felt, Then each hand name (e.g. "Pair of kings") and each win line (e.g. "You win $188") is on a single line
- [x] #2 Given a side-pot showdown result with Pot winners, Winners and Shown hands at 1280x720, When it is shown with Deal next hand, Then the result still stays on the felt clear of every seat and the board, and the page has no vertical or horizontal scroll
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. CSS only: result band always stacks (Hand over row, then one 2-line row per winner/shown hand: win/show line over hand name, both nowrap, cards beside; separator visually hidden)
2. Fixed 16 px line heights so row height is font-independent; width budget proven for longest strings (Quin wins $15,000; Full house, sevens over threes)
3. New e2e/result-lines.spec.ts: Range-based line counts under default, Verdana/DejaVu and monospace fonts in Chromium/WebKit
4. One TASK-3.26 locked test reworded for the stacked single-pot layout (Q-1)

Full spec: doit/TASK-3.28/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Q-1: unlocked TASK-3.26 e2e/side-pot-result.spec.ts; noted on owner.

Build: CSS-only always-stacked result band, nowrap 2-line rows, font-independent heights; new e2e/result-lines.spec.ts under default/wide/mono fonts; full e2e 519 pass; gate PASS. Removed 38 scratch screenshots accidentally committed in the spec commit.

Follow-ups: TASK-3.29 (10-seat big results overlap seats / overflow felt). doc-222.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The felt result band now always stacks: Hand over on top, then one two-line row per winner or shown hand (win/show line over the hand name, cards beside), each line nowrap. CSS only (src/ui/styles.css), plus new e2e/result-lines.spec.ts. Verified: npm test 1678 passed, full e2e 519 passed (Chromium and WebKit), CI green, judge PASS 5/5 with live 10-player play in default and Verdana fonts. Review: no blocking findings (2 NITs). Assumption to review: Q-1 the band always stacks (single pot too), reversing TASK-3.26 A-1; one TASK-3.26 locked test reworded. Follow-up: TASK-3.29 covers large results overlapping seats at 10 seats (J-1-01, J-1-02). Lesson: spec probes must write scratch output outside the repo (38 screenshots were committed, later deleted).
<!-- SECTION:FINAL_SUMMARY:END -->
