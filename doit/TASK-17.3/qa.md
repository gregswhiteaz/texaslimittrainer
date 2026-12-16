# TASK-17.3 Q&A (autopilot)

## Q-1: The scale-1 headroom check for "actions: 6-max flop facing a bet, one opponent" already fails on main (20.99 / 21.17 ms vs 18.75 ms headroom of its 25 ms target), a regression from TASK-17.1's bluff share (second equity run in recommendPostflop).
Options: (a) raise that spot's target 25 → 50 ms in this task (Recommended by the spec writer); (b) speed up recommendPostflop in src (out of scope); (c) leave it, out of this story's scope, and track it separately.
**Answer: autopilot did NOT accept (a)** — raising a timing target loosens an existing assertion, which autopilot may not do without the user's approval. Taken: (c). This story does not touch that check; the finding goes to a user-decision task (created by the orchestrator). Not a user decision. AC#1 (1.0 s bound) is unaffected; `npm run test:slow` (scale 20) still passes.

## Spec Detective notes
- A-1..A-6 accepted. Measured p95 0.54–14.54 ms vs 1.0 s. No src change, no re-pins.
