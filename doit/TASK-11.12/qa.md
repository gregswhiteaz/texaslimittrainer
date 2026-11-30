# TASK-11.12 Q&A (autopilot, 2026-11-30)

## Q-1 How to store trend summaries (persisted data format)
Measured today at 100,000 hands on an M4 Pro: Statistics opens in **p95 3,586 ms**. Almost all of that time is reading the full hand records, not computing.

Recommended: add version-1 summary records to the existing `meta` store, keyed `['trendSummary', sessionId, chunk]`, with up to 500 rows each.
- A summary row is written in the same transaction as its hand.
- Older hands get their summaries built and saved the first time Statistics opens.
- A summary with a wrong version or bad contents is rebuilt from the full hand records.
- No DB version bump and no migration: existing data is untouched, and the summaries are a rebuildable cache.
- Estimated open time after the change: 0.3–0.5 s at p95.

Autopilot check: this is reversible, deletes no user data and needs no credentials or money, so the recommended option can be taken.
**Answer: auto-accepted (recommended).** **Flagged for the user's review: this is a new persisted record type.**

## Recorded conflict: DoD#1 ("runs in CI as a non-flaky benchmark job")
The user's standing rule (2026-11-21) keeps speed checks opt-in only, never on every CI push. As in TASK-8.3 and TASK-9.8, the timing test lives in `e2e:slow` / `test:slow`, and no CI workflow is added. The standing rule wins over DoD#1.

## Q-2 (raised in build) Transaction scope of `add`
Recommended (blocked.json option 1): keep D-3. The hand, its summary row and the session update are written in one strict transaction. To allow that:
- Unlock TASK-3.10's locked tests/storage/session-records.acceptance.test.ts:128 and re-pin the expected store scope to include `meta`.
- Update the unlocked tests/storage/hand-store.test.ts:138 the same way.

The tests' intent is unchanged: everything is written in one strict transaction, and a ConstraintError changes nothing. No assertion is dropped.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 (raised in build) Range reads without IDBKeyRange
fake-indexeddb, which the tests use, has no global IDBKeyRange. The builder instead reads `meta` with getAll(), keeps only valid summary chunks, and get()s each hand that has no summary. The results match the spec's design.
**Answer: accepted as a recorded deviation.**
