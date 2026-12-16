# Changes: TASK-17.3

- `tests/advice/postflop.perf.test.ts` — `stateAfter` (split from `viewAfter`, optional deck), `bluffDeck` helper,
  `scale` parameter on `slowScenarios`, `BLUFF_HINT_BOUND_MS`, six `BLUFF_SCENARIOS`, and the opt-in test
  `bluff-share hint advice within 1.0 s at p95 (REQ-117.2)` (narrowing proof + fixed 1000 ms p95 timing); header
  comment lines. `ACTION_SCENARIOS`, existing targets and the headroom test unchanged.
- `README.md` — "Postflop advice" perf bullet: the bluff-share check, its 1000 ms bound and its command.

No new dependencies. No `src/`, `package.json` or workflow change.
