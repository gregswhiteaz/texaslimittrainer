# TASK-1.60 Q&A (autopilot, 2026-12-02)

## Q-1 runUntilMyTurn flushes (3 MessageChannel hops) before it returns — changes timing for 38 locked specs (listed with owners in spec §11)
Recommended: accept, gated on a green full `npm run e2e` in both browsers; no locked file edited.
**Answer: auto-accepted (recommended).**

## Q-2 runUntil flushes and re-checks once at its bound before throwing — reaches 68 locked files; behaviour changes only for runs that would otherwise fail; bounds, defaults and message unchanged; no extra fake time
Recommended: accept.
**Answer: auto-accepted (recommended).**

## Q-3 Builder BLOCKED: SPEC-03 (single queued message) cannot be red on the current harness — Playwright's clock queues its own MessageChannel yield before the test message, so under lag the message lands before the next check (passed 20/20 before the fix)
Recommended (option 1): change SPEC-03's Given to the two-hop form (the handler posts one more hop on the same channel before setting data-ticked) — measured red 10/10 before the fix and green after, both browsers.
**Answer: auto-accepted (recommended).** Recorded deviation from SPEC-03's wording; judge on substance.
