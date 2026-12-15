# Q&A — TASK-16.6 (autopilot)

- Q-1: Wording and position of the playtest bluff block. **Answer: auto-accepted (recommended)** — a `Bluff stats:` definitions line, then one `Bluffs: <style>, …` line per seated style in style order, between the Table/Line-up lines and `Style stats:`; `n/a` for empty denominators; every line marked `(reported, no pass bar)`. No locked test changes; only two unlocked `toContain` strings in tests/playtest/cli.test.ts move from 'Style stats: ' to 'Bluff stats: '.
