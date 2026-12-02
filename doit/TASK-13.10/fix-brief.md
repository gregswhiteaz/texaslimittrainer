# Fix brief — TASK-13.10 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] tests/support/screen-scale.test.ts:uncontended-null-reply-not-isolated (code review)
- Where: tests/support/screen-scale.test.ts:130
- Problem: SPEC-05 requires uncontendedBots to drop a bot whose replyAt is null, but the only such case (stamp(5, 'bot', 200, null)) is posted while stamp(3, 'hint', 100, null) is still unanswered, so it is dropped by the contention rule anyway. The null-reply branch is untested.
- Evidence: Mutation in a scratch copy: replacing `bot.replyAt !== null &&` with `true &&` in uncontendedBots (tests/support/screen-scale.ts:84) leaves all 9 unit tests passing.
- Expected fix: Add a separate case where every earlier request has replied and the bot itself has replyAt null, e.g. uncontendedBots([stamp(1, 'grade', 0, 10), stamp(2, 'bot', 20, null)]) toEqual [] (and keep it after an answered bot so the filter is shown to be specific).


## Also (orchestrator; strengthening only)
- MINOR e2e/screen-scale.spec.ts:review-run-store-write-unchecked (line ~455): end the review test with the same store-count check the hint test uses (hands > 100000 after play).
- MINOR e2e/screen-scale.spec.ts:slow-flag-inverted-name (line ~65): rename `SLOW` (true when slow tests are OFF) to `SKIP_SLOW`.
- For the MAJOR: show the new unit case fails with `bot.replyAt !== null &&` replaced by `true &&` in tests/support/screen-scale.ts, then restore; record in build-log.md.
Remove or loosen no assertion.
