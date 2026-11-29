# TASK-3.18 build log

## BUILD (r1)
- `session.ts`: widened `Speed`/`SPEEDS`; added `REALISTIC_MIN_DELAY_MS`, `REALISTIC_MAX_DELAY_MS`, `realisticDelayMs`, `botActionDelayMs(speed, nextWord)` with a private CSPRNG `cryptoWord`.
- New headless `src/table/bot-pace.ts` `scheduleBotAction`; `useTableSession` bot step uses it (0 ms while leaving, D-4). `SPEED_LABELS` gains Realistic.
- Tests: `tests/table/realistic-pace.test.ts` (SPEC-01, SPEC-03), `tests/table/bot-pace.test.ts` (SPEC-02), `tests/table/realistic-pace.acceptance.test.ts` (SPEC-04..06), `e2e/realistic-pace.spec.ts` (SPEC-07, SPEC-08 every push; SPEC-09 opt-in) on a new `e2e/support/realistic-harness.tsx`.
- Judgment calls: the SPEC-04 run advances the fake clock with `vi.advanceTimersToNextTimerAsync()` rather than 1 ms steps. Apply only runs in timer callbacks, so the measured gaps are the same, and the run takes ~0.1 s. The check/call user can bust, so the headless loops rebuy (`rebuy`) before the next deal. The e2e worker counters count only advice requests (`kind`) and replies (`ok`), so axe's timer worker (`axeWithPausedClock`) doesn't skew them. The every-push real-time assertion "run under 5 s" was dropped: `performance.now` is faked under `vi.useFakeTimers`, and wall-clock checks belong in the opt-in group.
- blocked.json: SPEC-08 "Ava's seat shows `All-in`". No seat UI renders an All-in label, so the test asserts 'Big blind $4' and stack '$0' instead (see blocked.json options).
- Fix during build: the opt-in run first timed out when the user faced `Call all-in $6`. `checkOrCall` now matches `/^Call (all-in )?\$\d+$/`.
- Commands and results:
  - `npm test`: 369 files passed / 11 skipped; 1615 tests passed / 60 skipped. Coverage: bot-pace.ts 100% lines, session.ts 99.59% lines.
  - `npm run lint`, `npm run typecheck`, `npm run format`: clean.
  - Playwright every-push run of the realistic and rapid pace specs: 8 passed, 8 skipped (opt-in) across chromium and webkit. The locked Rapid tests are unchanged and pass.
  - Opt-in SPEC-09 (`TLH_SLOW_TESTS=1`, chromium): 1 passed (7.5 min).
  - `npm run playtest -- --hands 10000 --seed 42` and the `--game sng` run: `Invariant violations: 0` for each.
  - Mutation `REALISTIC_MIN_DELAY_MS = 0`: SPEC-01 and SPEC-04 fail. Reverted.
  - `doit.py gate TASK-3.18`: build #1 PASS (989 lines, a warning against the 850 budget; 12 files).
