# TASK-2.25 changes

- `src/ui/config/GameConfigScreen.tsx` — bot-row label is `Seat {i + 1}` (clockwise position from the user) instead of the composition seat (D-1).
- `tests/ui/game-config-row-position.acceptance.test.tsx` — new render acceptance test (SPEC-01, SPEC-02).
- `e2e/config-row-order.spec.ts` — new Playwright spec, 6-max Mixed and 9-player Tough with pinned seating (SPEC-03).
- `tests/ui/home.acceptance.test.tsx` — locked (TASK-2.1): label amendment (§5 item 1).
- `tests/ui/game-config-lineup.acceptance.test.tsx` — locked (TASK-2.5): label amendment (§5 item 2).
- `tests/ui/game-config-players.acceptance.test.tsx` — locked (TASK-2.2): label amendment, unused `userSeat`/`botSeats` removed (§5 item 3).
- `tests/ui/game-config-random-seat.acceptance.test.tsx` — locked (TASK-2.13): label amendment, unused `userSeat` removed (§5 item 4).
- `e2e/lineup-choice.spec.ts` — locked (TASK-2.5): label amendment and position-to-seat mapping in the join (§5 item 5).
- `e2e/seat-style.spec.ts` — locked (TASK-2.8): label amendment (§5 item 6).
- `e2e/last-config.spec.ts` — locked (TASK-2.10): label amendment (§5 item 7).
- `e2e/players-choice.spec.ts` — locked (TASK-2.2, TASK-1.57): label amendment (§5 item 8).
- `e2e/randomise-lineup.spec.ts` — locked (TASK-2.9): label amendment (§5 item 9).

No new dependencies.
