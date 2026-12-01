
## BUILD (TASK-12.6) — blocked
- Implemented D-1..D-4 in SettingsScreen, App, TableScreen, Table; made the three D-5 locked edits with Edit; added tests/ui/auto-open-review.acceptance.test.tsx (2 tests) and tests/ui/review-hand-scope.acceptance.test.ts (1 test).
- `npx vitest run` on the SPEC-09 vitest list + new files: 18 passed / 2 failed; one was my nested-act mount (fixed, new files now 3/3 pass), the other is locked `tests/ui/settings-overlay.acceptance.test.tsx:163` (`toHaveLength(3)`, now 4 inputs).
- That file is TASK-12.3's locked test, not in D-5, and SPEC-10 requires it unchanged -> wrote blocked.json (SPEC-10) and stopped. e2e/auto-open-review.spec.ts, docs, the full suites and the Playwright runs were not done.

## FIX (continue build, fix-brief.md)
- Item 1 fixed: `tests/ui/settings-overlay.acceptance.test.tsx:163` `toHaveLength(3)` -> `toHaveLength(4)` with Edit, nothing else. Recorded deviation from SPEC-10 (file now differs from main), approved in qa.md Q-2.
- Item 2 fixed: added `e2e/auto-open-review.spec.ts` (SPEC-03..06, 08, 11; 5 tests) -> `npx playwright test e2e/auto-open-review.spec.ts` 10 passed (Chromium + WebKit). Docs: `docs/ui/navigation.md` (Play checkbox paragraph, overlay sentence, test list), `docs/ui/review.md` (auto-open from saved setting; review/badge scoped to hand number). `npm run format`, `npm run lint`, `npm run typecheck` ok; `npm test` exit 0: 483 files passed / 12 skipped, 1937 tests passed / 69 skipped.
- Item 3 fixed: `TLH_SLOW_TESTS=1 npx playwright test` on realistic-pace, speed-choice, table-speed (Chromium + WebKit): 25 passed / 1 skipped. Full `npx playwright test` alone: 731 passed / 33 skipped (slow group).
- Item 4 fixed: changes.md lists the new e2e, docs and the deviation file.
- Gate run fix-2 failed only on CPU-bound timeouts (maniac, bet-cap, check-styles, games, style-bots) because it overlapped my full Playwright run; npm test passes alone. Scope warn: 13 files vs budget 12 (the deviation file).
