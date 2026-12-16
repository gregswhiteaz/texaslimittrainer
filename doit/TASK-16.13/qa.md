# TASK-16.13 Q&A (autopilot)

## Q-1: Fold-chance spots for styles that never compute a fold chance
AC#1 asks for flop and river spots with 2 live opponents "where the fold chance is computed" for every style, but the Rock (river and c-bet probabilities 0) and the Calling station (never runs bluff rules) never compute it.
Options: (a) TAG and Maniac: only spots proven to compute the fold chance; Rock and Calling station: timed on the same 2-opponent flop and river spots, with the reason in the story doc (Recommended); (b) force the fold-chance path for Rock/Calling station via a test-only style override; (c) time bluff spots for TAG and Maniac only.
**Answer: auto-accepted (recommended)** — (a). Not a user decision. Reading of AC#1: every style is timed at p95 ≤ 100 ms; fold-chance spots are used wherever a style can compute one. No requirement or AC text changes.

## Spec Detective notes
- A-1..A-5 and D-2/D-3 accepted. Measured: ratio 1.079 (v1.1.0 181.8 s vs HEAD 196.1 s); p95 ≤ 1.02 ms. No network (no npm ci in the worktree).
