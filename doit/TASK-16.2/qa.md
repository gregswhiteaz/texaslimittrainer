# Q&A — TASK-16.2 (autopilot)

No ask items; spec writer resolved all points as codebase or assume (A-1..A-9). Spec Detective review: nothing missed. No locked tests touched.
- Q-1 (builder blocked.json): the locked TASK-6.19 test pins PlaytestSeams to exactly 3 keys; the spec adds onBet. Options: (1) edit the locked test to add `onBet: true` and expect 4 fields; (2) separate BetSeams interface; (3) another delivery route. **Answer: auto-accepted (recommended) — option 1**; unlocked under TASK-6.19, the pin stays exact (now 4 keys).
