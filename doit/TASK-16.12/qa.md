# TASK-16.12 Q&A (autopilot)

## Q-1: User-visible playtest text for the REQ-112.1 pass bar
Options: (a) judged all-TAG TAG `Bluffs:` line ends `(REQ-112.1 pass bar: won without showdown must be at least the mean)`; a miss adds `Outside band: TAG pure bluffs won without showdown <x>% (<a>/<b>), must be at least the mean break-even fold rate <y>% (REQ-112.1)`; help clause and "(REQ-027, REQ-111, REQ-112)"; re-pins locked tag-bluff-profile.acceptance.test.ts:56 (TASK-16.7) and unit cli.test.ts (Recommended); (b) keep "(reported, no pass bar)" everywhere (self-contradictory); (c) (a) plus a separate `Bluff profit:` line.
**Answer: auto-accepted (recommended)** — (a). Not a user decision. The locked re-pin replaces the expected suffix text with the new one; same check count, no assertion dropped.

## Spec Detective notes
- A-1..A-4 accepted. Measured margins +18.5..+18.9 points on seeds 42/7/1234: no re-tune needed.
