# Q&A — TASK-16.4 (autopilot)

- Q-1: TAG semi-bluff probability in tag.json. **Answer: auto-accepted (recommended) — 0.3** (Mixed TAG aggression 62.8 vs ceiling 66, 3.2 headroom for TASK-16.5 factors; HU c-bet 69.9%, river-bluff share 10.1%; user seat 1.61 BB/100).
- Q-2: 7 locked-test re-pins + 1 unlocked unit-test fix: river-bluff AC#7 problem list (TASK-16.1); tag-mixing (TASK-6.2) and tag-short-handed (TASK-7.37/7.46) via new independent tests/support/semi-bluff-oracle.ts; continuation-bet REQ-110.5 playtest (TASK-16.3); maniac examples A/D/E/H moved points (TASK-6.4/6.25); games AC#7 seed 47→48 (TASK-1.16); lone-fold-stats hand 3 replay words → [0x9e3779b9,1,2,103], v1.0.0 fixture untouched (TASK-15.2); bot-turn.test.ts seeded decideTag. **Answer: auto-accepted (recommended)**; no assertion removed or loosened.
- Note: 2 of the 3 TASK-16.7 slow failures now pass (short-handed WTSD 41.7/41.5); check-styles-three-seats aggression 62.1 still fails (>65 needed).
