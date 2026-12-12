## BUILD (TASK-15.2)

- `src/table/review.ts`: added `isLonePreflopFold` and `afterGradedLoneFold`; `opensReview` / `afterHandReview` code kept, doc comments updated (D-1).
- `src/ui/table/Table.tsx`: `foldWait` state + ref (D-2). Set in `onHandComplete` for a lone preflop fold; `onHandGraded` releases it (Correct) or opens the review with the stored entries (Minor/Major) only while the hand is still awaited (A-7). `holdNextHand` includes `foldWait !== null`; cleared in `onDealNext` and on a new hand number.
- Fixture: ran the stats test's `playSession` builder in a temporary `git worktree` at `6168bccf` (worktree removed), saved `tests/table/lone-fold-session.v1.0.0.json` (major 3, minor 1, 3 hands, 6 decisions).
- Deviation note (e2e only): the pinned words `[1353,1,2,3]` were found with `seatSession`'s all-TAG seats, but Game Config's default line-up is Mixed (Cal, a Maniac, raised before the user's small blind). The journey therefore sets every Opponents style select to TAG before Start game, so the app plays the same line-up as the SPEC-02 unit test. Pinned words unchanged.
- `e2e/offline.spec.ts`: `else await expect(dealNext(offline)).toHaveCount(0)` -> `else if (!played.acted) ...` (A-4).
- Commands: `npm run format` ok; `npm run lint` ok; `npm run typecheck` ok; `npm test` 526 files passed / 12 skipped, 2060 tests passed / 69 skipped, coverage thresholds held; `npx playwright test e2e/lone-fold-review.spec.ts` 8 passed (4 cases x Chromium/WebKit); check-panel/review/review-badge e2e passed; write-path `git diff --stat main -- ...` empty.
- Full `npm run e2e`: 877 passed, 47 skipped, 2 failed (save-failed.spec.ts:81 in Chromium and WebKit: hand 5's Major lone fold now holds, and the shared helper `advanceToHand` never clicks Deal next hand). The opt-in kill specs (session-kill, hand-records-kill) fail the same way. A trial helper fix (reverted) made all of them pass. BLOCKED on SPEC-11: see `blocked.json`.

## FIX (TASK-15.2, resolves blocked-1)

1. Fixed: `e2e/support/hand-records.ts` `advanceToHand` now clicks "Deal next hand" (exact name) before each slice when it is shown, as `e2e/rapid-pace.spec.ts` `toNextHand` does (recorded deviation). Listed in changes.md.
2. Fixed: `npm run e2e` 879 passed, 47 skipped, 0 failed (save-failed.spec.ts:81 now green in Chromium and WebKit). `TLH_SLOW_TESTS=1 npx playwright test e2e/session-kill.spec.ts e2e/hand-records-kill.spec.ts --project=chromium` 2 passed. `npm run lint` and `npm run typecheck` ok.
3. Kept: the e2e journey deviation stays (all five Opponents style selects set to TAG before Start game, so the pinned words `[1353,1,2,3]` fold round to the user's small blind as in the SPEC-02 unit test's all-TAG `seatSession`); noted in the BUILD section above.
