# Fix brief — TASK-3.14 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] e2e/opponent-stats.spec.ts:touch-pointerleave-check-cannot-fail (code review)
- Where: e2e/opponent-stats.spec.ts:116
- Problem: SPEC-06's 'stays open (no pointerleave close)' check passes even if the A-4 `pointerType !== 'touch'` filter is removed from the seat handlers, so it does not test the behaviour it claims to cover.
- Evidence: Without the filter, a tap on a closed seat goes: touch pointerenter -> {hover}, touch pointerleave -> null (or no-op), then click -> {seat, via:'tap'}. Whatever the event order, the click pins the panel, so the panel is open after the 300 ms wait either way. The filter only matters when the user taps a seat that is already pinned: an unfiltered pointerenter replaces {tap} with {hover}, pointerleave closes it, and the click then reopens it as {tap}. The pinned panel can never be closed by tapping its own seat. The test never taps a pinned seat a second time. (Reasoned from Table.tsx:311-321. Not run with the filter removed, because this review is read-only.)
- Expected fix: In the touch test, after the first tap opens Ben's panel, tap seat 2 again and assert `panels(page)` has count 0 (A-3 tap-to-close on a pinned seat). Then tap it once more to reopen it before tapping the board. This fails if the touch filter is dropped, and it also covers A-3's pinned close.

