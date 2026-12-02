# TASK-1.60 Q&A (autopilot, 2026-12-02)

## Q-1 runUntilMyTurn flushes (3 MessageChannel hops) before it returns — changes timing for 38 locked specs (listed with owners in spec §11)
Recommended: accept, gated on a green full `npm run e2e` in both browsers; no locked file edited.
**Answer: auto-accepted (recommended).**

## Q-2 runUntil flushes and re-checks once at its bound before throwing — reaches 68 locked files; behaviour changes only for runs that would otherwise fail; bounds, defaults and message unchanged; no extra fake time
Recommended: accept.
**Answer: auto-accepted (recommended).**
