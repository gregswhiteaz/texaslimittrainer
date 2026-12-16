# Build log: TASK-17.3

## BUILD (run 1)
- `tests/advice/postflop.perf.test.ts`: split `stateAfter` out of `viewAfter` (optional deck), added `bluffDeck`
  (spotDeck layout, Ah Qd vs Kc 8d 4s 2h 9c), a `scale` parameter on `slowScenarios` (default `SCALE`, so existing
  output is unchanged), `BLUFF_HINT_BOUND_MS = 1000`, six `BLUFF_SCENARIOS` and the opt-in test
  `bluff-share hint advice within 1.0 s at p95 (REQ-117.2)`. The test first proves the narrowing per scenario (hero
  seat 3 faces seat 2's bet on that street, `opponents` as listed, seat 2's range = `narrowRange(prev, board, 'bet',
  P)`, ≥ 1 bluff-pool combo, ≠ plain bet filter), then times at fixed scale 1. `ACTION_SCENARIOS`, targets and the
  headroom test are not edited.
- `README.md`: bluff-share check, its 1000 ms bound and its command in the "Postflop advice" perf bullet.
- No `src/`, `package.json` or workflow change.

### Commands and results
- `env -u CI ADVICE_PERF_SCALE=1 npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share` ×3: each
  `Tests 1 passed | 4 skipped (5)`, 6 `bluff share:` lines each time.
- `TLH_SLOW_TESTS=1 npx vitest run tests/advice/postflop.perf.test.ts`: `Tests 5 passed (5)`, duration 11.24 s
  (spec-time 10.0 s before this task: about +1.2 s to +2 s).
- Plain `npx vitest run tests/advice/postflop.perf.test.ts` (opt-in vars unset): `Tests 5 skipped (5)`, no
  `bluff share:` line.
- SPEC-04 diff check (removed lines touching `ACTION_SCENARIOS`/headroom/targets): 0.
- `npm run lint`: pass. `npm run typecheck`: pass. `npm test`: `Test Files 574 passed | 12 skipped (586)`,
  `Tests 2301 passed | 77 skipped (2378)`, coverage thresholds hold.
- Gate run 1 failed only because my own `npm test` still held the coverage directory lock (pid 61928) when the gate
  started. It was not a code failure. I waited for that run to exit (pass) before finishing.

### Build-time p95 (Apple M4 Pro, Node 22.18.0, CI unset, scale 1, bound 1000 ms)
| Scenario | Opp. | Method | p95 runs (ms) | Worst | Spec-time worst |
|---|---|---|---|---|---|
| flop bet, 1 opponent | 1 | sampled | 9.34 / 9.34 / 9.28 | 9.34 | 9.49 |
| flop bet, 2 opponents | 2 | sampled | 14.81 / 14.87 / 14.75 | 14.87 | 14.54 |
| turn bet, 1 opponent | 1 | exact | 3.36 / 3.48 / 3.34 | 3.48 | 3.64 |
| turn bet, 2 opponents | 2 | sampled | 13.55 / 13.46 / 13.71 | 13.71 | 13.88 |
| river bet, 1 opponent | 1 | exact | 0.75 / 0.85 / 0.73 | 0.85 | 0.54 |
| river bet, 2 opponents | 2 | exact | 4.09 / 4.13 / 4.08 | 4.13 | 5.79 |

Worst case 14.87 ms: a 98.5% margin under 1000 ms.
