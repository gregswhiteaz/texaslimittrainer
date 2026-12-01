# Fix brief — TASK-5.2 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] src/table/session.ts:nexthand-carry-empty-seat-untested (code review)
- Where: src/table/session.ts:666
- Problem: The key nextHand change (map over table.stacks and keep a not-dealt-in seat's 0 via `?? before`) is never exercised by any vitest test. Every nextHand call in the new tests starts from sitAndGoFinished (KINGS_SHOWDOWN), where all 6 seats are dealt in, so table.stacks and hand.players hold the same seats. Nothing finishes a hand that already has an empty seat and then calls nextHand, which is the second bust and every hand after it in a real sit-and-go.
- Evidence: Mutation run in a scratch copy of HEAD: reverting to `const stacks = hand.players.map(({ seat, stack }) => {` (the pre-change code) leaves all of tests/table, tests/ui, tests/stats and the 1,000-hand playtest acceptance green (187 files, 560 tests passed). With that revert, the hand after an empty seat would drop the seat from table.stacks. sitAndGoEmptySeat would then go false, and sessionRecord/parseSessionRecord would see the wrong shape. The e2e deals only one hand after resume and never calls nextHand on a hand with an empty seat. The playtest runner has its own sit-out logic and does not use nextHand.
- Expected fix: In tests/table/sit-and-go-empty-seats.test.ts (SPEC-10), take a finished hand with empty seats, for example `playHand(nineSeatsThreeEmpty(), CODE)` (already built there), or play out `dealHand(nextHand(sitAndGoFinished(ONE_BUST)), CODE)`. Then assert that `nextHand(table).stacks` has all 9 (or 6) seats in seat order, that the empty seats keep stack 0, that `sitAndGoEmptySeat(next, 7)` is true, and that `parseSessionRecord(handWrite(table, META).session)` succeeds.

