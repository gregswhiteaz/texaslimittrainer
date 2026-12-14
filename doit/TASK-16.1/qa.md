# Q&A — TASK-16.1 (autopilot)

- Q-1: TAG river-bluff probability and bluffs data shape. **Answer: auto-accepted (recommended)** — `"bluffs": [{ "rule": "river-bluff", "probability": 0.35, "justification": "…" }]` (a list like `deviations`); 0.35 gives 14.7% of river bets in a 20k all-TAG 6-max probe (band 8–20%); TASK-16.5/16.7 tune later.
- Q-2: re-pin the three locked "TAG postflop move = advice move" tests (tag-mixing TASK-6.2, tag-short-handed TASK-7.37/7.46, tag-short-handed-river TASK-7.47) to the advice move passed through riverBluff with the same seed (exact equality kept, each bluff pinned), and move sit-and-go-levels replay words [12,1,2,hand] → [13,1,2,hand] (TASK-5.4). **Answer: auto-accepted (recommended)**; unlocked under each owner.
- Note: postflop-folding AC#2 now passes; tag-short-handed WTSD (43.2/42.4) and check-styles-three-seats (62.8) remain TASK-16.7's, unedited.
