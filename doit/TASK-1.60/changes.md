# TASK-1.60 changes

- `e2e/support/paused-clock.ts` — new `flush(page)` (three MessageChannel hops, reuses `flushAndCount`); `runUntilMyTurn` flushes before it returns; `runUntil` flushes and re-checks once at its bound before throwing (same message, no extra fake time); new `delayMessageChannels(ms)` init script (slow page task queue); opt-in `TLH_E2E_MC_LAG=<ms>` knob in `installPausedClock`.
- `e2e/paused-clock-turn.spec.ts` — new harness self-tests SPEC-01 to SPEC-04 (SPEC-03 in the two-hop form, qa.md Q-3).

No new dependencies.
