# Changes: TASK-13.11

- `e2e/support/a11y-sweep.ts` — new: `checkState` (axe, then the play-money check, naming the state; D-3),
  `sweptScreenIds` (SCREEN_LIST coverage, D-2), `pageTexts` (copied from the locked `e2e/play-money.spec.ts`).
- `e2e/a11y-sweep.spec.ts` — new acceptance spec: launch states, migration error, the session flow over every
  SCREEN_LIST entry and AC#1–AC#3/AC#7 state, and the unlabelled-button and Deposit fixtures (SPEC-01..04, 06..08).
- `tests/ci/a11y-sweep.acceptance.test.ts` — new: the sweep runs in the default `npm run e2e` in both CI
  projects and has no skip/only/slow gate (SPEC-05).
- `docs/ui/accessibility.md` — new: swept states, server choice, failure messages, how to add a state (SPEC-10).
- `e2e/support/screen-list.ts` — header comment also names the accessibility sweep (comment only).
- `doit/TASK-13.11/changes.md`, `doit/TASK-13.11/build-log.md` — build records.

No new dependency. Nothing under `src/` changed.
