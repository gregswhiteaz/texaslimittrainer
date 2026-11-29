# TASK-2.11 Q&A (autopilot, 2026-11-28)

## Q-1 How Speed is chosen on Game Config (D-1)
Recommended: a two-option radio group like Game type. It has the label `Speed`, `role="radiogroup"`, and the radios "Rapid" and "Realistic" with `name="speed"` in that order, using the `config-choice` class. This matches the storyboard (`Config.dc.html:51-56`).
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Cross-story locked-test edits for the old read-only Speed row (D-2)
Recommended: yes, only for the lines listed in spec §5. Each file is unlocked under its owner before the build:
- `tests/ui/home.acceptance.test.tsx` (TASK-2.1)
- `tests/ui/game-config-game-type.acceptance.test.tsx` (TASK-2.4)
- `tests/ui/game-config-stake.acceptance.test.tsx` (TASK-2.3)
- `tests/ui/game-config-prefill.acceptance.test.tsx` (TASK-2.10)
- `e2e/last-config.spec.ts` (TASK-2.10)

Each edit replaces the expected values and keeps every check; no assertion is dropped.
**Answer: auto-accepted (recommended).** Unlocked by the orchestrator, and noted on each owner task.
