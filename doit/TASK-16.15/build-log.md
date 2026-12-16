## BUILD (TASK-16.15)

What I did: added `src/playtest/river-calls.ts` (`riverCallResults`, `riverCallSummary`, `RiverCallCheck`, `formatRiverCallReport`), wired `--check-river-calls` into `src/playtest/cli.ts` (parsing, three usage errors, `userPolicy` only with the flag, Options echo, report after the advice-check lines, exit code, USAGE), wrote the acceptance test (SPEC-01..06), the unit test (SPEC-07..10), re-pinned USAGE in `tests/playtest/cli.test.ts` (full literal plus the line-1 regex in the `--check-styles` test) with the new error cases (SPEC-11), and wrote `docs/advice/river-calls.md` (SPEC-12). No advice, bot, engine or bluff change. No locked test edited. No new slow test.

Commands and results (one at a time, nothing overlapping):
- `npx vitest run tests/playtest/river-calls.acceptance.test.ts` (no coverage): 6/6 pass, 11.4 s (AC#1 7.9 s, AC#5 2.2 s).
- `npx vitest run tests/playtest/river-calls.test.ts`: 4/4 pass. `npx vitest run tests/playtest/cli.test.ts`: 15/15 pass.
- `npm run -s playtest -- --hands 600 --seed 42 --lineup mixed --size 6 --check-river-calls`: 19 river calls, mean +3.86, 95% CI +1.20 to +6.51, passed, exit 0 (matches the spec prototype).
- `npm run -s playtest -- --hands 100 --check-river-calls`: exit 2, `Error: --check-river-calls needs --lineup (...)`.
- 100,000-hand run, alone: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-river-calls` — 568 s, exit 0:
  - `River calls: seat 1 follows the advice, 2687 river calls of a bot bet or raise, mean +2.28 big bets per call, 95% CI +2.10 to +2.46 (result = seat 1's net chips from the call to the end of the hand)`
  - `River call check: passed (REQ-114.3: mean at least 0)`
  - `Invariant violations: 0`, `Bots replaced: 916`. (Prototype: 2,688 calls, +2.27; the one-call difference is the exact bust reset of A-3, which the prototype left out.)
- `npm run format`, `npm run lint`, `npm run typecheck`: pass.
- `npm test` (first run): 1 failure — a second USAGE line-1 regex pin in `tests/playtest/cli.test.ts` (`--check-styles is a value-less run flag…`, not locked); re-pinned.
- `npm test` (second run): 574 files passed, 12 skipped; 2301 tests passed, 76 skipped; 265.6 s. Coverage: `river-calls.ts` 100% lines, `cli.ts` 100% lines. Under coverage AC#1 took 54.3 s, AC#5 11.1 s, the whole new acceptance file ≈ 70 s.
- Note: the harness moves foreground commands to the background after 180 s; for the 100k run and `npm test` I blocked on the process (`caffeinate -w`) until it exited and started nothing else meanwhile.
