# TASK-3.14 Q&A (autopilot, 2026-11-29)

## Q-1 Should aggression survive a resume? (persisted format, D-4)
Recommended (a): add optional `postflopAggressive` and `postflopCalls` to each `observed` entry of the session record. Both are always written, read as 0 when absent (so older records still load), and validated as whole numbers ≥ 0. This needs:
- one locked e2e helper edit in `e2e/observed-resume.spec.ts:124-125` (owner TASK-8.6)
- one unlocked unit-test edit in `tests/table/observed-record.test.ts:44-45`
**Answer: auto-accepted (recommended).** The orchestrator unlocks the e2e file under TASK-8.6 and notes it on the owner.

## Q-2 Panel text (user-visible, D-5)
Recommended: four lines: `VPIP 25%` / `PFR 15%` / `Aggression 40%` / `over 20 hands`. "—" shows when there isn't enough data. One hand reads "over 1 hand". Screen readers get the accessible name "Ben's stats"; there is no visible title.
**Answer: auto-accepted (recommended).** Listed for the user's review.
