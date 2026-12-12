# Fix brief — TASK-15.2 (resolves blocked-1, autopilot detective decision)

**Recorded deviation from the locked spec (approved by the orchestrator in autopilot; judge it on substance):**
Edit the shared, unlocked helper `e2e/support/hand-records.ts` `advanceToHand`. Before each slice, if a "Deal next hand" button (exact name) is shown, click it, the same way `e2e/rapid-pace.spec.ts` `toNextHand` does. This is the change you already trialled. It fixes `e2e/save-failed.spec.ts:81` (Chromium + WebKit) and the opt-in kill specs (`e2e/session-kill.spec.ts`, `e2e/hand-records-kill.spec.ts`), which fail because the J♠9♠ hand-5 lone fold graded Major now holds for Deal next hand under REQ-104. No locked test is edited, and no assertion is dropped.

Items:
1. Make the `advanceToHand` edit and list the file in changes.md (file 9 of 9).
2. Run the full `npm run e2e` (must be all green), plus `TLH_SLOW_TESTS=1 npx playwright test e2e/session-kill.spec.ts e2e/hand-records-kill.spec.ts --project=chromium`.
3. Keep the e2e journey deviation (all five opponents set to TAG so `[1353,1,2,3]` folds to the user's small blind) and note it in build-log.md.
