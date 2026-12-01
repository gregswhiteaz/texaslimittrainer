## Build (BUILD mode)
- Locked edits first (Q-4): `tests/table/short-stack.acceptance.test.ts` (stop test re-pinned to `sitAndGoOver`/`'over'`; per-case expected values; assertion count kept or raised), `tests/table/rebuy.acceptance.test.ts` (line 101 `'over'`; line 205 the stored sit-and-go user-on-0 record now parses per SPEC-08), `tests/table/session.acceptance.test.ts` (type only).
- Implemented session.ts, session-record.ts, table-view.ts, Table.tsx, useTableSession.ts, styles.css per spec §5. `nextHand` maps over `table.stacks` (not `hand.players`) so empty seats keep their 0 entry.
- `tests/table/next-hand.test.ts` (unit, not locked) re-pinned for A-5.
- New tests per §10, the `SIT_AND_GO_EMPTY_SEAT` scenario/scene, `test:slow` entry.
- Commands:
  - `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run format` — done.
  - `npm test` — 1 failed | 1737 passed | 66 skipped (1804 tests, 427 files). The one failure is the locked `tests/ui/bust-continue.acceptance.test.tsx` (TASK-9.2), which contradicts SPEC-07; see blocked.json.
  - `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/sit-and-go-empty-seats.acceptance.test.ts` — 3 passed (10,000-hand run 22 s, 1,000-hand 3.8 s, CLI 13.5 s).
  - `npx playwright test e2e/sit-and-go-empty-seat.spec.ts` — 2 passed (Chromium, WebKit).
  - `npx playwright test` (full suite, run alone) — 587 passed, 21 skipped (the existing opt-in slow/kill specs), 0 failed.
- Stopped with `doit/TASK-5.2/blocked.json` (SPEC-07 vs locked tests/ui/bust-continue.acceptance.test.tsx).

## FIX (fix-brief, qa.md Q-5)
1. Fixed: `tests/ui/bust-continue.acceptance.test.tsx` (unlocked under TASK-9.2) — the sit-and-go input in "a held review with chips left or in a sit-and-go shows Deal next hand" re-pinned from `BUST` to `withFinalStacks([0, 1979, 1500, 1500, 1500, 2521], sitAndGo)` (only bot seat 1 busts; the user at index 4 keeps 1,500; 9,000 total). Still 3 cases, still 2 checks per input, name unchanged, no assertion removed.
2. Fixed: `doit/TASK-5.2/blocked.json` was already gone.
3. Ran in order: `npm run typecheck` clean; `npm run lint` clean; `npm test` 1738 passed | 66 skipped (1804 tests, 427 files), exit 0; `npx vitest run tests/golden` 300 passed (7 files).

## FIX round 1
- Item 1 [MAJOR] nexthand-carry-empty-seat-untested: fixed. I added the test "nextHand after a hand with empty seats carries every seat and keeps the empty seats on 0" to tests/table/sit-and-go-empty-seats.test.ts. It plays `playHand(nineSeatsThreeEmpty(), CODE)` and calls nextHand, then asserts: stacks hold seats 1-9 in order, seats 6/7/8 are on 0, sitAndGoEmptySeat is true for each, and the finished hand plus the hand played after it both round-trip through parseSessionRecord(handWrite(...).session). Mutation check: with the old `const stacks = hand.players.map(({ seat, stack }) => {` put back temporarily, the new test fails (`expected [1,2,3,4,5,9] to deeply equal [1..9]`). The real code was then restored and src shows no diff.
- Commands: format clean; npm test 416 files passed / 11 skipped, 1739 tests passed / 66 skipped; lint and typecheck pass (gate fix-2). The first gate run failed only because my npm test was running in the background at the same time (coverage directory lock).
