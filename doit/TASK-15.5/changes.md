# Changes — TASK-15.5

- `src/ui/table/useCheckPanel.ts` — modified: optional `paused` / `now` arguments; while paused no hide timer runs and the time left is kept (`holdWait`); on resume the panel hides after exactly that time (SPEC-02, SPEC-03).
- `src/ui/table/Table.tsx` — modified: `settingsOpen` state declared before the panel hook; `useCheckPanel(settingsOpen, options.clockNow)`.
- `tests/ui/check-panel-pause.acceptance.test.tsx` — created: Vitest fake-timer acceptance tests for SPEC-02, SPEC-03.
- `e2e/check-panel-settings.spec.ts` — created: Playwright journey (Chromium + WebKit, paused clock) for SPEC-01, SPEC-05, incl. the axe check with the overlay over the panel.
- `docs/ui/review.md` — modified: "Check panel" paragraph on the Settings pause (SPEC-07).

No new dependencies.
