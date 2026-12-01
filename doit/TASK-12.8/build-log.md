# TASK-12.8 build log

## BUILD
- Implemented D-1..D-4: `withBotBanter` + `Bot banter` checkbox (SettingsScreen), `useBanter(..., enabled = true)`,
  `botBanter` prop through Table/TableScreen/App. No new timers, no CSS, no storage change.
- D-5 locked-test edits made with Edit only: settings.spec.ts (+`Bot banter` in list and Tab order),
  settings-overlay.acceptance (6 → 7), opponent-styles.acceptance (Display checkboxes 1 → 2). No assertion removed.
- New tests: tests/ui/bot-banter.acceptance.test.tsx (4), tests/ui/bot-banter.test.tsx (2), e2e/bot-banter.spec.ts (2),
  e2e/bot-banter-replay.spec.ts (1, opt-in slow). The 1,000-hand on/off runs are computed once in `beforeAll`
  (each run plays its own session); file ≈ 8.8 s, under the A-5 10 s budget.
- Commands:
  - `npx vitest run tests/ui/bot-banter.test.tsx` → 2 passed.
  - `npx vitest run tests/ui/bot-banter.acceptance.test.tsx` → 4 passed (8.75 s).
  - `npm run format`, `npm run lint`, `npm run typecheck` → clean.
  - `npm test` → 498 files passed, 12 skipped; exit 0 (coverage thresholds hold).
  - `npx playwright test e2e/bot-banter.spec.ts e2e/settings.spec.ts` → 10 passed (Chromium + WebKit).
  - `npx playwright test` realistic-pace, speed-choice, table-speed, banter, settings*, opponent-styles,
    auto-open-review, deck-colours, default-speed, storage-warning, bot-banter → 106 passed, 2 skipped (slow-only).
  - `TLH_SLOW_TESTS=1 npx playwright test e2e/bot-banter-replay.spec.ts` → 2 passed (Chromium + WebKit); the pinned
    game first shows a bubble in hand 5, so hands 1..5 are compared.
- Scope: 14 files (budget 14); ≈ 709 changed lines vs budget 620 (warn band; the four new test files are 642 lines).
