# TASK-8.3 changes

- `tests/support/hint-speed.ts` — new. Pure helpers: `HINT_CARD_LIMIT_MS`, `LONG_TASK_LIMIT_MS`, `hintLimitMs` (env override validation), `hintReport`, `slowHints`, `blockingTasks`; imports `p95` from `./bot-speed`.
- `tests/support/hint-speed.test.ts` — new. Every-push unit tests (SPEC-03, SPEC-04, SPEC-05).
- `e2e/support/hint-speed-harness.tsx` — new. Test-only page: the real `Table` at `#root[data-players]` seats with the production advice worker, review auto-open off.
- `e2e/support/table-harness-bundle.ts` — modified. Added `HINT_SPEED_ENTRY`, `HintSpeedSample`/`HintSpeedRecord` (`window.__tlhHintSpeed`), `buildHintSpeedHarness`, `instrumentHintSpeed` (long tasks, Hint clicks, painted-card frame) and `openHintSpeedHarness`.
- `e2e/hint-speed.spec.ts` — new. Two opt-in (TLH_SLOW_TESTS=1), Chromium-only tests (SPEC-01, SPEC-02, SPEC-06, SPEC-07, SPEC-09 origin check).
- `package.json` — modified. Appended `e2e/hint-speed.spec.ts` to the `e2e:slow` script only.
- `README.md` — modified. "Hint card" bullet in the performance list after "Bot decisions".

No new dependencies. No `src/` changes.
