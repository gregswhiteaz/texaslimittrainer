# Changes: TASK-2.13

- `src/table/session.ts` — `Seating`, `uniformIndex` (exact rejection sampling), `drawSeating` (D-1), `configWithSeating` (rotation, D-3).
- `src/ui/App.tsx` — `seatingWords()` 2-word CSPRNG source (D-2); `startTable` opens the Table with the drawn, rotated config.
- `src/ui/config/GameConfigScreen.tsx` — You row reads "Seat chosen at random each session" (D-4).
- `e2e/support/table-harness-bundle.ts` — `stubReplayWords` pins 2-word requests to `0, 0`; new `stubSeatingWords` init script (D-6).
- `tests/table/random-seat.test.ts` — new unit test (SPEC-07).
- `tests/table/random-seat.acceptance.test.ts` — new acceptance tests (SPEC-01, SPEC-02, SPEC-03).
- `tests/ui/game-config-random-seat.acceptance.test.tsx` — new render acceptance test (SPEC-06).
- `e2e/random-seat.spec.ts` — new Playwright acceptance tests (SPEC-04, SPEC-05, SPEC-06 browser check).
- `tests/ui/home.acceptance.test.tsx` — Q-3: You row expected text.
- `tests/ui/game-config-lineup.acceptance.test.tsx` — Q-3: You row expected text (two rows).
- `tests/ui/game-config-players.acceptance.test.tsx` — Q-3: You row expected text.
- `e2e/players-choice.spec.ts` — Q-3: You row expected text.
- `e2e/lineup-choice.spec.ts` — Q-3: import `stubSeatingWords`, pin seating words `0, 0` before `page.goto`.
- `e2e/seat-style.spec.ts` — Q-3: same one-line pin plus import.
- `e2e/randomise-lineup.spec.ts` — Q-3: same one-line pin plus import.
- `e2e/review.spec.ts` — Q-3: same one-line pin plus import.

No new dependencies.
