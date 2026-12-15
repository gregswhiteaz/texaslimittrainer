# Q&A — TASK-18.1 (autopilot)

- Q-1: label a river bet where the bot's seven cards already make a straight or flush (board-made) though the range model calls it Draw? **Answer: auto-accepted (recommended) — no label**; only a draw that truly missed (no straight and no flush in the bot's seven cards) is labelled (D-3).
- Q-2: register the bluff-label state in the locked shared a11y sweep (e2e/a11y-sweep.spec.ts, owner TASK-13.11) with one added test calling checkState(page, 'table:review-bluff-label', 'real'). **Answer: auto-accepted (recommended) — yes**; additive only, unlocked under TASK-13.11 (the owner; not TASK-18.1).
