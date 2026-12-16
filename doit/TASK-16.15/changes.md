# TASK-16.15 changes

- `src/playtest/river-calls.ts` (new): `riverCallResults` (seat 1's river-call results of one hand in big bets, A-1/A-2), `riverCallSummary` (Welford mean and 95% CI), `RiverCallCheck` (advice-following seat-1 policy, A-3 observed-stats snapshot with exact bust reset, running tally), `formatRiverCallReport` (the two report lines and the REQ-114.3 verdict).
- `src/playtest/cli.ts` (modified): parse `--check-river-calls` (duplicate, replay-mode, missing `--lineup` and `--help` errors), set `PlaytestOptions.userPolicy` only with the flag, echo it in `Options:`, print the report after the advice-check lines, add its verdict to the exit code, extend `USAGE`.
- `tests/playtest/river-calls.acceptance.test.ts` (new): SPEC-01..SPEC-06 acceptance tests.
- `tests/playtest/river-calls.test.ts` (new): SPEC-07..SPEC-10 unit tests.
- `tests/playtest/cli.test.ts` (modified): USAGE literal and the line-1 regex in the `--check-styles` test re-pinned; new error cases for `--check-river-calls` (SPEC-11).
- `docs/advice/river-calls.md` (new): what the check measures, call definition, CI formula, pass bar, how to run it, measured 100,000-hand figure (SPEC-12).

No new dependencies.
