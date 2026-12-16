# TASK-16.15 Q&A (autopilot)

## Q-1: CLI text for --check-river-calls
Options: accept the §5 lines (`River calls: seat 1 follows the advice, <n> river calls of a bot bet or raise, mean <m> big bets per call, 95% CI <lo> to <hi> (result = seat 1's net chips from the call to the end of the hand)`; `River call check: passed (REQ-114.3: mean at least 0)`; failure lines for a negative mean and for no calls), the three error messages, ` [--check-river-calls]` before ` [--check-styles]` in USAGE plus a new last help line (Recommended); flag at the end of USAGE line 1 (breaks locked check-advice test); an `Outside band:`-style line.
**Answer: auto-accepted (recommended)** — as written. Not a user decision. No locked test changes.

## Spec Detective notes
- A-1..A-8 accepted. Measured 100k Mixed 6-max seed 42: 2,688 river calls, mean +2.27 BB/call, 95% CI +2.09 to +2.46 (~9.5 min). No advice or bluff change.
- Requirements-level finding (for the user, not decided here): the REQ-114.3 bar (mean >= 0 per call, counting the whole pot) is lenient — a sabotaged river advisor still scored +1.37. Recorded for the final report; a stricter measure would need a requirements change.
