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

## FIX round 1
- Item 1 [MAJOR] fixed: removed the `TLH_SLOW_TESTS` skip from `e2e/bot-banter-replay.spec.ts` and its entry in the `package.json` `e2e:slow` script (Q-2); test timeout 240 s -> 60 s, per-play `maxRealMs` 100 s -> 25 s. Spec A-6 not edited (spec is locked; deviation recorded by orchestrator as Q-2).
- Q-2 MINORs: both runs now play to the result of hand H+5 (H = first-bubble hand) and compare stored actions for hands 1..H+5; local `headerHand` removed and imported from `e2e/support/hand-records.ts` (added a not-null assertion). No assertion removed.
- Runs: `npx playwright test e2e/bot-banter-replay.spec.ts` 2 passed (chromium 5.8 s, webkit 6.0 s); `npx playwright test e2e/settings e2e/bot-banter` 36 passed; `npx playwright test e2e/banter.spec.ts` 4 passed; prettier unchanged, eslint and tsc clean.
