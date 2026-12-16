## BUILD (TASK-18.4)

- `src/table/review.ts`: `bluffCheckTip(view, names, unit)` — `action` parameter removed; gate is river + owed > 0; named action = last river `bet`/`raise` (`findLastIndex`); call site and doc comment updated.
- Re-pinned `tests/table/bluff-check.test.ts` (fold/raise nulls removed, bet-then-raise now expects the Ben $16 raise tip, AC#5 re-raise tip and a nothing-owed null added); 11 `expect(` calls before and after.
- New `tests/table/bluff-check-river.acceptance.test.ts` (6 tests, SPEC-01..05, 07) and `tests/ui/review-bluff-check-river.acceptance.test.tsx` (1 test, SPEC-06). All AC strings matched first run.
- `docs/ui/review.md` updated (SPEC-11); `npm run format` re-padded the "What an entry shows" table.
- Commands: `npm run format` ok; `npm run lint` ok; `npm run typecheck` ok; `npm test` exit 0 — 579 files passed, 12 skipped; 2319 tests passed, 77 skipped; coverage All files 91.46% stmts / 91.55% branches. `npm run e2e` exit 0 — 908 passed, 48 skipped, 0 failed (incl. "Hand Review with a bluff-catching tip" in Chromium and WebKit). SPEC-10 `git diff --quiet main -- …` exit 0.
- No locked test edited; no blocked.json.
