# Q&A — TASK-16.7

- Q-1: AC#7 cannot be met by tuning (3-seat all-TAG aggression 62.0–62.6 for every bluff setting). **Answer: USER (2026-12-15): option (a), YES** — re-pin the locked check-styles-three-seats `> 65` assertion to TAG's REQ-027 band (≥ 45 and ≤ 66), with a comment citing this measurement (owner TASK-7.46), and reword AC#7 to match (done in Backlog).
- Q-2: CLI text for judged TAG bluff figures. **Answer: auto-accepted (recommended)** — ` (band 8.0-20.0%)` after a judged figure's `(part/whole)`; failures as `Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)` / `Outside band: TAG heads-up c-bet rate 80.1% (band 60.0-80.0%)` in the style Outside-band list (Style check: failed, exit 1); `--check-styles` help line gains the all-TAG 6-max clause.
