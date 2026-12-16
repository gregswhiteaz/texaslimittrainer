# Changes: TASK-18.4

- `src/table/review.ts` — `bluffCheckTip(view, names, unit)`: drops the `action` parameter (A-1); tip shows on every river decision with something owed, naming the last river `bet`/`raise` record (A-2); `storedReviewEntries` call and `StoredReviewEntry.bluffCheck` comment updated.
- `tests/table/bluff-check.test.ts` — re-pinned unit test (owner TASK-18.3, not locked): "bluffCheckTip names the last river bettor on every river decision that owes chips"; still 11 `expect(` calls (SPEC-08).
- `tests/table/bluff-check-river.acceptance.test.ts` — new acceptance tests SPEC-01..05, SPEC-07.
- `tests/ui/review-bluff-check-river.acceptance.test.tsx` — new acceptance test SPEC-06.
- `docs/ui/review.md` — title lists TASK-18.4; "Bluff check tip" section and `bluff-check` table row describe the new rule (SPEC-11).

No new dependencies.
