# Fix brief — TASK-11.8 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] src/stats/trends.ts:style-counts-trust-inconsistent-record (security review)
- Where: src/stats/trends.ts:173
- Problem: trendHand now computes the user's style counts from stored hand records, and spec §8 says these are safe because parseHandRecord validated them. parseHandRecord only checks each field's shape and seat references. It does not check that the board matches how the hand ended or the streets of its actions. handStyleCounts assumes showdowns <= sawFlop (a showdown implies a 5-card board). A record that passes validation with result.endedBy 'showdown' and board [] (or 1-2 cards, or flop/turn/river actions on an empty board) counts showdowns=1 and sawFlop=0. Summed over the 1,000-hand window, WTSD can go over 100% or show 'not enough data' while W$SD still has a value. That gives a misleading label, and the 'N of 5 in range' count is wrong too. Nothing crashes: trendHand runs inside the per-record try/catch in hand-store.ts:250, and every field it reads is shape-validated.
- Evidence: Stored IndexedDB hands record (untrusted per spec §8; changed through devtools/extension, or corrupted) -> hand-store.ts:250 parseHandRecord accepts it (board: cards(…,0,5) with no link to endedBy or action streets) -> trends.ts:173 trendHand -> style-stats.ts handStyleCounts: sawFlop = board.length>=3 ? 1 : 0, showdowns = endedBy==='showdown' && !folded -> style-summary.ts styleSummary sums the window -> healthy-ranges.ts fraction('wtsd') = showdowns/sawFlop. A local probe ran KINGS_SHOWDOWN with board set to [], which passed parseHandRecord. With 2 such copies plus 1 real hand, the heads-up block shows 'WTSD 300.0% too high', inRange 0.
- Expected fix: Make an inconsistent record either invalid or neutral, and add a regression case (e.g. in tests/table/hand-record-validation or tests/stats/trends). Preferred: in parseHandRecord, reject board lengths 1-2, reject an action whose street needs more board cards than the record has (flop>=3, turn>=4, river=5), and reject result.endedBy 'showdown' with a board under 5 cards (the engine only reaches showdown after the river or a full runout, hand.ts:640-680). Minimal alternative: in handStyleCounts, count a showdown only when sawFlop is 1, so showdowns <= sawFlop always holds and every style fraction stays within 0..100%.


## Orchestrator guidance for the MAJOR (style-counts-trust-inconsistent-record)
Use the reviewer's **minimal fix**: in `handStyleCounts`, count a showdown (and a won showdown) only when `sawFlop` is 1, so WTSD and W$SD can never go above 100%.
Do NOT tighten `parseHandRecord` in this story. That parser belongs to other stories and their locked tests.
Add a regression test: a record with `endedBy: 'showdown'` and an empty board must give `showdowns=0` (or keep WTSD ≤ 100%). Prove the test fails on the current code.
The Session Report uses the same function. Confirm its locked tests still pass, since real records always have sawFlop=1 at a showdown.
