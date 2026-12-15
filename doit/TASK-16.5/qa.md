# Q&A — TASK-16.5 (autopilot)

- Q-1: TAG bluff factor values (bluffFactors in tag.json). **Answer: auto-accepted (recommended) — scare-card 1.5, acting-last 1.3** (prototype: Mixed TAG aggression 63.2 vs ceiling 66; HU c-bet 74.9% in 60–80%; river-bluff share 10.9% in 8–20%; user seat 1.58 BB/100).
- Q-2: Re-pin locked tests/table/sit-and-go-levels.acceptance.test.ts (owner TASK-5.4) replay words [13,1,2,hand] → [26,1,2,hand] so the Sit & Go still deals all 100 hands. **Answer: auto-accepted (recommended)**; no assertion removed or loosened.
- Note: check-styles-three-seats (TASK-16.7) 3-seat aggression 62.1 → 62.0, still the only expected slow failure.
