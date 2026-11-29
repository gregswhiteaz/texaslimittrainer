# TASK-3.18 changes

- `src/table/session.ts` — `Speed = 'rapid' | 'realistic'`, `SPEEDS` gains `'realistic'`; new `REALISTIC_MIN_DELAY_MS` (800), `REALISTIC_MAX_DELAY_MS` (2900), `realisticDelayMs(word)` and `botActionDelayMs(speed, nextWord = cryptoWord)` (one CSPRNG `Uint32Array(1)` word per Realistic bot action; Rapid draws nothing).
- `src/table/bot-pace.ts` — new, headless: `BotActionSchedule`, `scheduleBotAction` (decision on the next macrotask, applied at max(delay, decision); one 0 ms timer at delay 0; cancel clears both timers).
- `src/ui/table/useTableSession.ts` — the bot step uses `scheduleBotAction` with `leaving ? 0 : botActionDelayMs(speed)` (D-4); doc comment updated.
- `src/ui/config/GameConfigScreen.tsx` — `SPEED_LABELS` gains `realistic: 'Realistic'`.
- `tests/table/realistic-pace.test.ts` — new unit tests (SPEC-01, SPEC-03).
- `tests/table/bot-pace.test.ts` — new unit test on fake timers (SPEC-02).
- `tests/table/realistic-pace.acceptance.test.ts` — new fake-clock 200-action run and heads-up all-in model (SPEC-04, SPEC-05, SPEC-06).
- `e2e/realistic-pace.spec.ts` — new Playwright acceptance: paused-clock checks every push (SPEC-07, SPEC-08), real-time 200-action check opt-in (SPEC-09).
- `e2e/support/realistic-harness.tsx` — new test-only Realistic page, scenes `six-max` and `heads-up-all-in` (D-6, A-7).
- `e2e/support/table-harness-bundle.ts` — `buildRealisticHarness()`, `RealisticScene`, `openRealisticHarness(page, bundle, words, scene)`.
- `package.json` — `e2e:slow` also runs `e2e/realistic-pace.spec.ts`.
- `README.md` — "Realistic pace" bullet after the Rapid pace bullet.

No new dependencies.
