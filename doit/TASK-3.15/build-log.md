## BUILD (TASK-3.15)
- Added `withSpeed`, `setSpeed`, the Table header Speed radiogroup (`onSpeedChange`), shared `SPEED_LABELS`, `.table-speed` styles, A-5 doc comment.
- Locked edits (D-4) only as specified: table.acceptance strips the `table-speed` radiogroup (1-button count kept); table.spec `expectNoBuyInControl` keeps select/textarea/a at 0 and requires input count 2 = the 2 radios of the "Speed" radiogroup. No other assertion changed.
- Tests: `tests/table/table-speed.test.ts` (2), `tests/ui/table-speed.acceptance.test.tsx` (1), `e2e/table-speed.spec.ts` (3 x chromium/webkit, all paused clock).
- What makes each new interaction test fail:
  - SPEC-04 (realistic switch): bot step reading the start speed (`botActionDelayMs(initialTable.config.speed)`) — spot-checked: FAILS. Also `setSpeed` no-op — spot-checked: FAILS.
  - SPEC-05 (rapid switch): same `initialTable.config.speed` mutation — spot-checked: FAILS (pending action not shown within 100 fake ms); `setSpeed` no-op — spot-checked: FAILS.
  - SPEC-06 (stored speed): `handWrite({ ...table, config: initialTable.config }, …)` — spot-checked: FAILS; `setSpeed` no-op — spot-checked: FAILS.
  All mutations reverted.
- Commands: `npm run format` (ok); `npm run lint` (0 errors); `npm run typecheck` (ok); `npm test` (390 files passed, 11 skipped); `npx playwright test e2e/table-speed.spec.ts` (6 passed).
- Full `npm run e2e`: 487 passed, 21 skipped, 0 failed (exit 0). No vitest/playwright processes left running.
