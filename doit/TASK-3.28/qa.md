# TASK-3.28 Q&A (autopilot, 2026-11-29)

## Q-1 Always-stacked result band and its locked-test edit
Recommended: on every result, single pot included, "Hand over" sits on its own row. Each winner or shown hand gets a 2-line row with its cards beside it, and the `·` separator is hidden visually in those rows (it stays in `textContent`).

The locked test `e2e/side-pot-result.spec.ts::a single-pot result stays on one row` (owner TASK-3.26, its SPEC-02) becomes `a single-pot result puts Hand over above the Winners list`. Only that test changes. This reverses TASK-3.26 A-1, which stacked the band only with side pots. The alternative of keeping it side by side fails the single-line guarantee on Linux fonts.
**Answer: auto-accepted (recommended).** Listed for the user's review. The orchestrator unlocks the file under its owner(s) and notes it there.
