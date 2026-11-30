# Fix brief — TASK-11.12 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] src/stats/trend-summary.ts:style-counts-not-consistent (security review)
- Where: src/stats/trend-summary.ts:86
- Problem: parseRow accepts any 8 non-negative safe integers as a row's style counts. A valid hand record can only produce per-hand counts of 0 or 1 with handsDealt = 1, voluntary/preflopRaised <= handsDealt, showdowns <= sawFlop and showdownsWon <= showdowns (the TASK-11.8 MAJOR fix in handStyleCounts, style-stats.ts:60-61). A summary row is now used instead of the full record, so a tampered or corrupted meta chunk that passes parseTrendSummary brings back the impossible percentages that TASK-11.8 closed: WTSD > 100%, W$SD > 100%, VPIP/PFR > 100%.
- Evidence: Untrusted IndexedDB meta value ['trendSummary', S, 0] → trendData metaValues → parsedChunk/parseTrendSummary (passes) → rows map → rowHand → TrendData.hands → style-summary.ts:62 addStyleCounts → styleStats pct(). A PoC through the real parseTrendSummary with style {handsDealt:1, voluntary:500, preflopRaised:900, sawFlop:1, showdowns:50, showdownsWon:70, ...} parsed as valid and styleStats returned {vpip: 50000, pfr: 90000, wtsd: 5000, wsd: 140}. Because the chunk is valid, it is never rebuilt from the full record, so the bad values stay.
- Expected fix: In parseRow, accept a style object only if it could come from handStyleCounts: every count is 0 or 1, handsDealt === 1, voluntary <= handsDealt, preflopRaised <= voluntary (or <= handsDealt, matching handStyleCounts), showdowns <= sawFlop and showdownsWon <= showdowns, plus any other invariant handStyleCounts guarantees. Otherwise fail('style'), so the whole chunk is rebuilt from the validated full records. Add a SPEC-07/SPEC-08 test with the WTSD > 100% row.


## Orchestrator additions for this fix round
These MINORs are folded into the round because they are real defects.

1. **Code MINOR `summary-request-error-aborts-hand-write`: real data loss.**
   - In `add()`, give the summary `get` and `put` requests `onerror` handlers that call `event.preventDefault()` and `event.stopPropagation()`, so a failure in either cannot abort the hand write.
   - Add a test: make the summary request fail asynchronously, then check that the hand is still stored and the transaction commits.
2. **Code / security MINOR `chunk-not-checked-against-key`.** Accept a chunk only when its stored key equals `summaryKey(chunk.sessionId, chunk.chunk)`. Otherwise treat it as invalid, so it is rebuilt. Add a test.
3. **Security MAJOR `style-counts-not-consistent`.** Fix it as the brief says:
   - Accept a row's style counts only when each is 0 or 1, `handsDealt` is 1, and the subset relations hold.
   - Add a test with the WTSD > 100% row. The chunk must be rejected and rebuilt from the full records.

**Prove each new test fails without its fix.** Revert the fix temporarily, run the test, then restore the fix.

**Not tracked, leave as is:** quadratic row grouping, the `completedAt` canonical form, and the `unhintedMajors` upper bound.
