# Build log — TASK-5.8

## BUILD
- `Table.tsx`: `deal-next` shows "See results" on `sitAndGoOver(table)` with a held review and calls the new `onSeeResults` prop (D-1); `Table` passes `() => onLeave(sessionId)` (D-2).
- Replay words found with a scratch Vitest script in the session scratchpad (6 players, button 6, hand 30, check/call):
  bust seed (4: 4,000, 5: 60, 6: 4,940) words [1, 1, 2, 3] → user calls preflop and flop, final 4,060 / 0 / 4,940, 3rd of 6;
  win seed (5: 8,940, 6: 60) words [1, 4, 2, 3] → preflop call, flop check + call, user 9,000, 1st of 6. Stacks as A-3; button 6 chosen.
- `e2e/support/hand-records.ts`: `act` regex `/^Call \$\d+$/` → `/^Call \$?\d+$/`. Sit-and-go Call buttons have no $ (TASK-5.3), so `playToResult` with `play: 'call'` timed out on every sit-and-go test before this change.
- Hold proof: temporarily changed `sitAndGoEndDelay(table, holdNextHand || leaving)` to `sitAndGoEndDelay(table, leaving)` in useTableSession.ts → `npx playwright test e2e/sit-and-go-see-results.spec.ts`: 6 failed (report opened / table gone after runFor(5000)). Restored (no diff) → 6 passed.
- Commands: `npx vitest run` on the new and the related locked UI files → 9 passed; `npx playwright test e2e/sit-and-go-see-results.spec.ts` → 6 passed (Chromium + WebKit); `npm run format`, `npm run lint`, `npm run typecheck` → clean; `npm test` → exit 0, 421 files passed, 11 skipped; 1758 tests passed, 66 skipped.
- Related locked Playwright specs (sit-and-go-finish, bust-continue, sit-and-go-empty-seat, sit-and-go-chips) → 12 passed. Full Playwright suite not run here (left to the gate/CI).
