# Changes: TASK-2.11

- `src/ui/config/GameConfigScreen.tsx` — Speed radio group (Rapid, Realistic; D-1) with its own `speed` state from `config.speed`; Start game passes `{ ...config, speed }` (D-4).
- `src/table/settings.ts` — `gameConfigDefaults(settings)`: the session defaults at the Settings default speed (D-3); imports only `./session`.
- `src/ui/App.tsx` — Game Config mounts after both launch reads settle (A-1) and gets `gameConfigDefaults(settings)`; unused `DEFAULT_SESSION_CONFIG` import dropped.
- `docs/storage/last-config.md` — speed note: Game Config starts at the Settings default speed, never this record.
- `docs/storage/settings.md` — Game Config reads `defaultSpeed` each time it opens; TASK-12.5 adds the control.
- `e2e/support/realistic-harness.tsx` — stale "No app UI can choose Realistic yet" comment updated.
- `tests/table/game-config-defaults.test.ts` — new unit test (SPEC-06).
- `tests/ui/game-config-speed.acceptance.test.tsx` — new render acceptance tests (SPEC-01, SPEC-02).
- `e2e/speed-choice.spec.ts` — new Playwright acceptance tests (SPEC-01, SPEC-03 to SPEC-08), paused clock only.
- `tests/ui/home.acceptance.test.tsx` — Q-2 amendment: two more `<input ` entries (speed radios).
- `tests/ui/game-config-game-type.acceptance.test.tsx` — Q-2 amendment: seven radio `true`s.
- `tests/ui/game-config-stake.acceptance.test.tsx` — Q-2 amendment: seven radio `true`s.
- `tests/ui/game-config-prefill.acceptance.test.tsx` — Q-2 amendment: `speedValue` reads the checked `name="speed"` radio's label.
- `e2e/last-config.spec.ts` — Q-2 amendment: lines 141/150 assert the Speed group's Rapid radio is checked (plus a `speed` locator helper for it).

No new dependencies.
