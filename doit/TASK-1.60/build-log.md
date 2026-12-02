# TASK-1.60 build log

## BUILD (blocked on SPEC-03)

- Added `delayMessageChannels` and the `TLH_E2E_MC_LAG` knob to `e2e/support/paused-clock.ts`, and wrote `e2e/paused-clock-turn.spec.ts` (SPEC-01 to SPEC-04), with no other change to the harness.
- Red run before the fix: `npx playwright test e2e/paused-clock-turn.spec.ts --workers 1` gave 4 failed and 4 passed.
  - SPEC-01 failed (chromium): `clock never read Played 15:10 · 198 hands/hr after 1000 ms fake / 26 ms real`.
  - SPEC-01 failed (webkit): `clock never read Played 15:10 · 198 hands/hr after 1000 ms fake / 35 ms real`.
  - SPEC-02 failed in chromium and webkit: the last 1000 ms interval call was `clear`, where `set` was expected.
  - SPEC-03 passed in both browsers, so it was NOT red. It also passed 20/20 with `--repeat-each=10` in both browsers.
  - SPEC-04 passed in both browsers, as expected.
- Tried a two-hop variant of SPEC-03 (the handler posts once more before setting the flag). It failed 10/10 before the fix (`… after 1000 ms fake / 47-62 ms real`).
- Fix: `flush(page)`, the flush in `runUntilMyTurn`, and the flush plus re-check at `runUntil`'s bound.
- Run after the fix (two-hop variant in place), `--repeat-each=3 --workers 1` on both browsers: 24/24 passed. SPEC-03 was then put back to the spec's exact single-message form.
- Blocked: `doit/TASK-1.60/blocked.json` (SPEC-03 cannot be red as specified). Not run yet: SPEC-05 under lag, the full `npm test` and `npm run e2e`, the slow suites, lint, typecheck and format.

## FIX (resolves the BUILD block, qa.md Q-3)

- Item 1: fixed. SPEC-03 in `e2e/paused-clock-turn.spec.ts` now uses the two-hop form: the handler posts one more message on the same channel, then sets `data-ticked`.
  - Red before the fix: the flush and re-check were taken out of `runUntil` for the run, then put back. `npx playwright test e2e/paused-clock-turn.spec.ts -g "last slice" --repeat-each=5 --workers 1` gave 10/10 failed across chromium and webkit (`runUntil: condition not met after 1000 ms fake / 48-53 ms real`).
  - Green after the fix: `npx playwright test e2e/paused-clock-turn.spec.ts --repeat-each=3 --workers 1` gave 24/24 passed in both browsers.
- Item 2: done.
  - SPEC-05, after the fix: `TLH_E2E_MC_LAG=20 npx playwright test e2e/session-clock.spec.ts -g "1-hour pause" --repeat-each=5 --workers 1 --timeout 90000` gave 10 passed, 0 failed (both projects, 4.1 min). `e2e/session-clock.spec.ts` is unchanged.
  - SPEC-05, before the fix: both flushes were taken out for the run, then put back. The same command without `--repeat-each` gave 2 failed (`clock never read Played 30:00 · 100 hands/hr after 1000 ms fake / 23 ms real` in chromium, `/ 32 ms real` in webkit).
  - `npm test`: 520 files passed and 12 skipped. Tests: 2045 passed, 69 skipped.
  - `npm run e2e` (Q-1 gate): 864 passed, 46 skipped, 0 failed, exit 0 (3.2 min).
  - `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts` (both projects): 25 passed, 1 skipped, 0 failed.
  - `npm run typecheck`: exit 0. `npm run lint`: clean, and Prettier reports every file formatted.
