# Changes: TASK-5.2

## Source
- `src/table/session.ts` — new `sitAndGoEmptySeat` and `sitAndGoOver`; `NextStep` swaps `'stopped'` for `'over'`; `dealHand` deals only seats with chips in a sit-and-go and throws "The sit-and-go is over"; `nextHand` carries every seat's stack (a seat not dealt in keeps its 0) and moves the sit-and-go button with `nextButton` (kept when fewer than 2 seats have chips); `nextHandDelay` uses `sitAndGoOver`; `completedHand.seats` lists only dealt-in seats; `sitAndGoStopped` removed.
- `src/table/session-record.ts` — `parseSessionRecord` accepts stack 0 for any sit-and-go seat; `SessionRecordSeat.stack` doc updated.
- `src/table/table-view.ts` — `SeatView.empty?: true` and the empty-seat field values; slots counted over every config seat, the user's position over the seats in play (null when fewer than 2 or the button is not among them).
- `src/ui/table/Table.tsx` — an empty seat renders as a blank outline with a visually hidden "Empty seat"; no "Deal next hand" while `sitAndGoOver`.
- `src/ui/table/useTableSession.ts` — `dealAfterDone` uses `sitAndGoOver`.
- `src/ui/styles.css` — `.seat-empty` dashed outline.
- `package.json` — the new playtest acceptance file added to `test:slow`.

## Tests
- `tests/table/sit-and-go-empty-seats.acceptance.test.ts` (new) — SPEC-01, 02, 04, 07, 08, 09.
- `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx` (new) — SPEC-03, SPEC-07 (UI).
- `tests/stats/sit-and-go-leak-position.acceptance.test.ts` (new) — SPEC-06.
- `tests/playtest/sit-and-go-empty-seats.acceptance.test.ts` (new) — SPEC-05 (10,000-hand cases in the slow group).
- `tests/table/sit-and-go-empty-seats.test.ts` (new) — SPEC-10, SPEC-11; includes nextHand after a hand with empty seats (all seats carried, empty seats stay 0, the next hand's write parses).
- `e2e/sit-and-go-empty-seat.spec.ts` (new) — SPEC-12.
- `tests/support/table-scenarios.ts` — `sitAndGoFinished` helper and the `SIT_AND_GO_EMPTY_SEAT` scenario.
- `e2e/support/table-scenes.tsx` — the `'sit-and-go-empty-seat'` scene.
- `e2e/support/table-harness-bundle.ts` — `'sit-and-go-empty-seat'` added to the `TableScene` union (needed for `openTableScene`).
- `tests/table/short-stack.acceptance.test.ts` — locked edit (Q-4): the "seat on 0 stops" test re-pinned to the new rules (`sitAndGoOver`, `'over'`, the bot-bust cases play on).
- `tests/table/rebuy.acceptance.test.ts` — locked edit (Q-4): `'stopped'` → `'over'` at line 101; the stored sit-and-go user-on-0 record now parses (SPEC-08) instead of throwing.
- `tests/table/session.acceptance.test.ts` — locked edit (Q-4): `'stopped'` → `'over'` in the `steps` type.
- `tests/ui/bust-continue.acceptance.test.tsx` — locked edit (Q-5, unlocked under TASK-9.2): the sit-and-go input in "a held review with chips left or in a sit-and-go shows Deal next hand" re-pinned to a bot-only bust (`[0, 1979, 1500, 1500, 1500, 2521]`), since a sit-and-go user bust now ends the game (SPEC-07).
- `tests/table/next-hand.test.ts` — unit test re-pinned to A-5: `completedHand` lists only dealt-in seats instead of throwing for an extra seat (it still throws when the user is not dealt in).

No new dependencies.
