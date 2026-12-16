# TASK-16.14 Q&A (autopilot)

## Q-1: How should `--check-styles` judge a Calling station bluff?
Options: (a) new `NO_BLUFFS` map through `judgeForbiddenBluffs`, one `Outside band: Calling station <kind> <n> (must be 0)` line per non-zero count, no `Bluff limits:` line, help clause ", and the Calling station never bluffs"; re-pins three locked tests (semi-bluff TASK-16.4, continuation-bet TASK-16.3, river-bluff TASK-16.1) from "no entry" to `probability === 0` (Recommended); (b) add to FORBIDDEN_BLUFFS (breaks six assertions in rock-bluff-profile); (c) audit line only (fails AC#4 wording).
**Answer: auto-accepted (recommended)** — (a). Not a user decision. The three locked re-pins replace an expected value (entry absent → probability 0) with the same check count; no assertion dropped.

## Spec Detective notes
- A-1..A-5 accepted as written.
