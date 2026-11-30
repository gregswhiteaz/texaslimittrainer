# TASK-6.13 changes

- `tests/support/bot-speed.ts` — new. Pure helpers: style/size/street lists, limit, `cellQuotas`, nearest-rank `p95`, `styleReport`, `slowStyles`, `decisionLimitMs` (env override validation).
- `tests/support/bot-speed.test.ts` — new. Unit tests for the helpers (SPEC-02, SPEC-04, SPEC-05); runs on every push.
- `e2e/support/bot-speed-harness.ts` — new. Test-only IIFE entry setting `window.__tlhBotSpeed`: samples decision points with `runPlaytest` (seatStyles all one style, sizes 2/6/10) and times each `handleAdviceRequest` bot call.
- `e2e/support/table-harness-bundle.ts` — modified. Added `BOT_SPEED_ENTRY` and exported `buildBotSpeedHarness()`.
- `e2e/bot-speed.spec.ts` — new. Opt-in (TLH_SLOW_TESTS=1), Chromium-only timing test (SPEC-01, SPEC-03, SPEC-06).
- `package.json` — modified. Appended `e2e/bot-speed.spec.ts` to the `e2e:slow` script only.
- `README.md` — modified. "Bot decisions" bullet in the performance list.

No new dependencies. No `src/` changes.
