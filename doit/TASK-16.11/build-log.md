# Build log — TASK-16.11

## BUILD

- Fixture capture (spec §5): `git worktree add --detach <scratchpad>/v110 v1.1.0` (HEAD `4254c346`), symlinked
  `node_modules`, copied `tests/support/v110-compat.ts` and a throwaway `tests/capture/capture.test.ts` into it, ran
  `npx vitest run tests/capture/capture.test.ts` (2 passed, 0.6 s); `npx tsc --noEmit -p .` in the worktree was
  clean, so the helper compiles at v1.1.0. Output: `deals.json` 7,907 bytes (40 deals, sizes 2–10, cash + sng,
  sng levels up to 10, every board 5 cards); `stored-data.json` 217,553 bytes (`dump.version` 6; stores hands 24,
  meta 6, reports 1, sessions 2, settings 1; latest report rate tiles begin `Hands played 16`; paused sng session
  present). Copied both into `tests/fixtures/v1.1.0/`, then `git worktree remove --force` (untracked capture files
  and symlink) and `git worktree prune`; `git worktree list` shows only the main tree.
- Wrote `tests/support/v110-compat.ts`, the three acceptance tests, `.prettierignore` line, two doc paragraphs.
- Run command (3 files, no coverage): 3 files, 8 tests passed, 5.1 s.
- AC#1 replay timing (SPEC-10): `bluff-replay` 1,000-hand test 4.9 s without coverage (Run command); 25.6 s under
  `npm test` with coverage, inside the full parallel suite (worker test 0.15 s). Below the 60 s limit.
- `npm run format`: only formatting of the new test file. `npm run lint`: clean. `npm run typecheck`: clean.
- `npm test`: exit 0 — 554 files passed, 12 skipped; 2,197 tests passed, 69 skipped; coverage thresholds met
  (statements 91.15%, branches 91.29%, functions 87.75%, lines 91.59%). Duration 196 s.
- `npm run e2e`: exit 0 — 904 passed, 48 skipped (3.3 min).
- `TLH_SLOW_TESTS=1 npm run test:slow`: 32 files passed, 1 failed; 133 tests passed, 1 failed (1,099 s). The one
  failure is the expected `tests/playtest/check-styles-three-seats.acceptance.test.ts` (TASK-16.7), not edited.
- SPEC-10 grep (no `TLH_SLOW_TESTS` / `performance.now` / `Date.now` in the 3 new tests) and `package.json`
  unchanged: pass. SPEC-11: no path under `src/`, `e2e/` or `tools/` changed.
- Suites run one at a time; no background processes left. Scratch logs deleted.
