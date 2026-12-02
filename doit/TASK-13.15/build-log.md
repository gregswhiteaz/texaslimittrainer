# TASK-13.15 build log

## BUILD (2026-12-02)
- Tests first: `e2e/support/end-faults.ts` (`failSessionEnds(count)`, `endAttempts`), new `e2e/session-end-failed.spec.ts` (4 tests × chromium/webkit), Q-4 edit of `e2e/session-end-retry.spec.ts`, `tests/ui/end-left-session.test.ts`, `tests/ui/end-failed-screen.acceptance.test.tsx`, SPEC-08 assertion in `tests/table/session-report-time.test.ts`.
- Red, before the fix:
  - Unit: `end-left-session.test.ts` and `end-failed-screen.acceptance.test.tsx` failed (modules missing); `session-report-time.test.ts` passed on today's (correct) order.
  - e2e, with `EndFailedScreen.tsx` present but App unchanged (`npx playwright test e2e/session-end-failed.spec.ts e2e/session-end-retry.spec.ts`): 10 failed, 0 passed. The 8 new tests failed at `expect(heading 'Session report not saved').toBeFocused()` (element not found: App went Home silently); `session-end-retry` failed on the missing Back to Home button.
- AC#3 / SPEC-09 mutation (temporary, restored by Edit; `git diff src/table/session-report.ts` empty afterwards):
  - Spec's literal swap (drop the spread at :218, `{ ...report, style, ...(playingMs) }` at :224): `npx vitest run tests/table/session-report-time.test.ts` exit 1, but it fails on the earlier `timeTiles(report(9, 300_000))` check of the same test, because no-hand reports then lose `playingMs` altogether.
  - Order-only swap (keep the base spread; on the style path `const { playingMs, ...rest } = report; return { ...rest, style, ...playingMs }`): exit 1, failing on the SPEC-08 assertion `keys.indexOf('playingMs') < keys.indexOf('style')` (expected 9 to be less than 8).
  - Restored: 3 passed.
- Fix: `src/ui/end-left-session.ts`, `src/ui/error/EndFailedScreen.tsx`, App `endFailure` state + `endInFlight` ref + `retryEnd` / `endFailedHome`, `.end-failed-retry` button style, docs paragraph.
- SPEC-07 sanity mutation (temporary, restored): without the `endInFlight` ref check, the two-clicks test fails in both browsers (`endAttempts` 3, expected 2).

Commands:
- `npx vitest run` on the 3 unit files — 6 passed.
- `npx playwright test e2e/session-end-failed.spec.ts e2e/session-end-retry.spec.ts` — 10 passed.
- `npm run format` — run. `npm run lint` — pass. `npm run typecheck` — pass.
- `npm test` — exit 0: 520 files passed, 12 skipped; 2045 tests passed, 69 skipped.
- `npm run e2e` — exit 0: 854 passed, 46 skipped (3.1 min).
- `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts` (chromium + webkit) — exit 0: 25 passed, 1 skipped (7.6 min).
- Final `npm run lint` and `npm run typecheck` — pass. No suites left running; scratch files deleted.

## FIX r1
- 1. MINOR App.tsx:stale-retry-outcome-after-home — fixed. The `endInFlight` boolean is now the `endRetry` attempt ref. A Retry applies its outcome only if it is still the current attempt, and Back to Home clears that ref. A late outcome is ignored, so the session's stored state stays as it was (ended if saved, paused if not). Back to Home is still enabled, so the SPEC-06 markup is unchanged.
- Test: new e2e case "Back to Home during a Retry stays Home when that Retry saves the report" in `e2e/session-end-failed.spec.ts`. New `holdSessionEnd` init script in `e2e/support/end-faults.ts`: the retry's transaction commits but its `oncomplete` is held. The test clicks Back to Home, then releases. `releaseSessionEnd` returns after a MessageChannel round trip, which runs after the render that the outcome scheduled. No timers. The test asserts that Home is still shown with no report or failure heading and no Resume, that the session has `endedAt`, and that exactly one report exists for that session with 2 hands.
- Mutation (temporary, restored by Edit): with the `endRetry.current !== attempt` check removed, the new test fails in chromium and webkit with `--repeat-each 3`, 6/6 runs (Main menu not found at :151). Restored: it passes.
- Both session-end e2e specs, chromium + webkit: 12 passed. `npm run lint`: pass. `npm run typecheck`: pass. `npm run e2e`: exit 0, 856 passed, 46 skipped. `npm test`: exit 0, 520 files passed, 12 skipped; 2045 tests passed, 69 skipped.
- Gate runs fix-4 and fix-6 failed only because my own `npm test` was running at the same time ("coverage report directory already in use"). This was not a code failure. Nothing is left running.
