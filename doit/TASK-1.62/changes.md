# Changes — TASK-1.62

- `e2e/last-config.spec.ts` — (locked by TASK-2.10, unlocked under Q-1; lines added only) imports `flush` and `delayMessageChannels`; `launch()` honours the opt-in `TLH_E2E_MC_LAG` forced-lag knob; `reloadWithLast()` runs `flush(page)` before seeding so the loaded page's launch read finishes first; a comment at `toHaveLength(1)` explains why exactly one error is right. `toHaveLength(1)` unchanged.

No new dependencies.
