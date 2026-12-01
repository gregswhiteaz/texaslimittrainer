# TASK-2.13 Q&A (autopilot, 2026-11-29)

## Q-1 Game Config bot-row "Seat N" labels once the user seat is random
Recommended: keep the rows unchanged. The table never shows seat numbers.
**Answer: auto-accepted (recommended).** Listed for the user's review. Once the user seat is random, the Game Config labels no longer match the seat numbers stored in the session. The difference doesn't show at the table.

## Q-2 Fairness design (D-1, D-2)
Recommended:
- The seat and the button are each drawn exactly uniformly from crypto words, using rejection sampling (`w < floor(2^32/n)*n`, then `w % n`).
- The two draws are independent.
- The draw runs once per new session, never on resume, rebuy or next hand.
- Words 0,0 give today's seating.

**Answer: auto-accepted (recommended).**

## Q-3 Cross-story locked-test amendments (D-6)
Recommended:
- Change the You-row text to "Seat chosen at random each session" in:
  - `tests/ui/home.acceptance.test.tsx` (TASK-2.1)
  - `tests/ui/game-config-lineup.acceptance.test.tsx` (TASK-2.5)
  - `tests/ui/game-config-players.acceptance.test.tsx` (TASK-2.2)
  - `e2e/players-choice.spec.ts` (TASK-2.2)
- Add one `addInitScript(stubSeatingWords, [0, 0])` line, plus its import, in:
  - `e2e/lineup-choice.spec.ts` (TASK-2.5)
  - `e2e/seat-style.spec.ts` (TASK-2.8)
  - `e2e/randomise-lineup.spec.ts` (TASK-2.9)
  - `e2e/review.spec.ts` (TASK-9.1)

No assertion is dropped. Any other locked-test failure goes back to the orchestrator.
**Answer: auto-accepted (recommended).** The orchestrator unlocks each file under its owner and notes it on the owner task.
