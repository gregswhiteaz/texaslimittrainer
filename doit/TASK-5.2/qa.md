# TASK-5.2 Q&A (autopilot, 2026-11-29)

## Q-1 How an empty seat looks (user-visible)
Recommended:
- the seat keeps its place in the ring, drawn as a faint dashed outline
- no visible text
- a screen-reader-only label: "Empty seat"
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Persisted format: sit-and-go session record seats may hold stack 0
Recommended: yes, with no new field.
- Older records stay valid.
- A cash bot on 0 is still rejected.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Interim end state before TASK-5.7 (user busts, or one player holds every chip)
Recommended: a new `'over'` step plus `sitAndGoOver()`.
- No more hands are dealt.
- The last result stays on screen.
- There is no "Deal next hand" button.
- Leave table is the way out.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-4 Edit locked tests that pin the 'stopped' behaviour
Files: tests/table/short-stack.acceptance.test.ts (TASK-3.21) and tests/table/rebuy.acceptance.test.ts (TASK-3.11).
Recommended: yes. Unlock them under their owners with the commands in spec §10. Replace or re-pin the expected values; no assertion is dropped and the check count stays the same. A one-word type edit is needed in tests/table/session.acceptance.test.ts:43.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-5 (raised during the build) Edit TASK-9.2's locked tests/ui/bust-continue.acceptance.test.tsx
The sit-and-go case expects "Deal next hand" on a held review where the user ends on 0. SPEC-07 and D-2 remove that dead button.
Recommended:
- Unlock the file under TASK-9.2.
- Re-pin only the sit-and-go case to a hand where only a bot busts, e.g. `withFinalStacks([0, 1979, 1500, 1500, 1500, 2521], sitAndGo)`. "Deal next hand" still shows there.
- Keep the 3 cases with 2 checks each, and keep the test name.
**Answer: auto-accepted (recommended).** Listed for the user's review.
