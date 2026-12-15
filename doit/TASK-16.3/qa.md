# Q&A — TASK-16.3 (autopilot)

- Q-1: TAG c-bet probability in tag.json. **Answer: auto-accepted (recommended) — 0.6** (all-TAG 6-max HU c-bet 69.0% in 60–80% band; river-bluff share 10.4%; Mixed TAG aggression 61.7 vs ceiling 66). Final tuning: TASK-16.7.
- Q-2: re-pin 4 locked tests — river-bluff.acceptance AC#7 problem list (TASK-16.1), tag-mixing (TASK-6.2), tag-short-handed (TASK-7.37/7.46) via the independent oracle tests/support/cbet-oracle.ts (written from REQ-110, never calls the new c-bet code), bet-record.acceptance AC#1/AC#3 hand 790 values (TASK-16.2). **Answer: auto-accepted (recommended)**; no assertion removed or loosened.
- Note for TASK-16.7: 3-seat TAG aggression falls 62.8 → 61.9 (needs > 65); short-handed WTSD now 42.10 / 42.02 (limit 42).
