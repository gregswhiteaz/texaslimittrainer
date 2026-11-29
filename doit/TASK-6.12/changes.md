# TASK-6.12 changes

- `src/bots/lineup.ts` — `seatStyleList(styles)`: user seat 1 plus bots named `BOT_NAMES` with the listed styles.
- `src/playtest/runner.ts` — `PlaytestOptions.seatStyles`, seated and replaced (cash) like a preset; RangeError with `lineUp` or a wrong length.
- `src/playtest/cli.ts` — per-seat `--lineup` lists (A-1, A-3): parsing and validation in run and replay modes, list error, `--styles`-with-list error, echo in Options/Line-up/Replay lines, USAGE text.
- `src/playtest/winrate.ts` — `mergeTally` (parallel Welford combination); `fixed` exported for pooled rows.
- `src/playtest/shards.ts` — `--strength` mode: parsing, `planStrengthShards`, `parseBotRows`, `poolStrength`, pooled and TAG strength lines, verdict-aware `Result:` and exit code, USAGE.
- `.github/workflows/tag-strength.yml` — new manual-dispatch workflow running `npm run playtest:million -- --strength`.
- `package.json` — `test:slow` lists `tests/playtest/tag-strength.acceptance.test.ts`.
- `README.md` — documents per-seat `--lineup` lists, `playtest:million -- --strength` and the workflow (exits 1 until TASK-6.32).
- `tests/playtest/lineup-list.acceptance.test.ts` — new: SPEC-04, SPEC-05.
- `tests/playtest/million-strength.acceptance.test.ts` — new: SPEC-09, SPEC-10, SPEC-11.
- `tests/playtest/tag-strength.acceptance.test.ts` — new: SPEC-01, SPEC-03 (opt-in slow), SPEC-15.
- `tests/ci/tag-strength-workflow.acceptance.test.ts` — new: SPEC-14.
- `tests/playtest/cli.test.ts` — USAGE pin updated; SPEC-06, SPEC-07 cases.
- `tests/playtest/shards.test.ts` — `strength: false` in existing parse results, USAGE pin; SPEC-12, SPEC-13 cases.
- `tests/playtest/winrate.test.ts` — SPEC-13 `mergeTally` property test.
- `tests/bots/lineup.test.ts` — SPEC-08 `seatStyleList`.
- `tests/playtest/runner.test.ts` — SPEC-08 `seatStyles` runner case.

No new dependencies.
