# TASK-3.19 Q&A (autopilot, 2026-11-29)

## Q-1 Thousands separators on sit-and-go chip amounts of 1,000 or more (D-4)
Recommended: (a) use separators, e.g. `1,500` and `Raise to 1,200`, so chips read the same way as grouped dollars. This reverses TASK-3.7 D-4/Q-2, which chose plain digits so they would match the then-ungrouped dollar labels.

Under (a), one locked-test edit is needed: `e2e/game-type-choice.spec.ts:95` (owner TASK-2.4) changes from `toContainText('1500')` to `toHaveText('1,500')`. That makes the check stricter, not weaker.
**Answer: auto-accepted (recommended).** Listed for the user's review. The orchestrator unlocks the file under its owner(s) and notes it on them.

## Defect fixed in scope (spec codebase finding)
The sit-and-go Table showed `$` on stacks, "This street", pots, action lines and win text. The story description says sit-and-go chip amounts have no `$`, so this story fixes those sites through one `amountUnit(config)`.
