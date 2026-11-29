# Spec: TASK-6.12 — Prove TAG beats tables of each weaker style

Status: READY (approved 2026-11-28, autopilot)
Task: TASK-6.12 · Parent/epic: TASK-6 · Requirements: REQ-030.1, REQ-030.3, REQ-062.1 (REQ-030.2 is run and reported only; its pass bar is TASK-6.32) · Dream: limit-holdem-trainer

## 1. Summary
`npm run playtest -- --lineup` also accepts a per-seat list of style tokens (`tag,maniac,maniac,maniac,maniac,maniac`),
so the three REQ-030 strength tables (TAG against five Calling stations, five Maniacs or five Rocks) can be played
headless. A bad token or a list whose length differs from `--size` is rejected with the accepted tokens and the
expected seat count. The million tool gains a `--strength` mode that runs those three tables as shards, pools each
style's BB/100 and 95% CI across shards, and fails unless TAG's pooled lower bound is above 0 at every table. A new
on-demand workflow runs it, and the three seed-42 100,000-hand results are recorded in the story notes. The Maniac
table fails today (§9), so `--strength` and the workflow exit 1 until TASK-6.32 lands (Q-3, option B); no check in
`npm test`, `test:slow` or push CI requires the Maniac table to pass.

## 2. Scope
- In scope:
  - `src/bots/lineup.ts`: `seatStyleList(styles)` builds the seats for a per-seat list.
  - `src/playtest/runner.ts`: `PlaytestOptions.seatStyles` (styles of seats 2..size) seats the list exactly as a
    preset is seated, including same-style replacement of busted bots in cash.
  - `src/playtest/cli.ts`: parse, validate, echo and replay per-seat lists; USAGE text.
  - `src/playtest/winrate.ts`: `mergeTally` (Chan et al. parallel combination of two Welford tallies).
  - `src/playtest/shards.ts`: `--strength` parsing, `planStrengthShards`, Bot-row parsing, pooling, strength
    verdict lines and exit code.
  - `.github/workflows/tag-strength.yml` (new, manual dispatch only) running `npm run playtest:million -- --strength`.
  - `package.json` `test:slow` gains the new slow test file; README documents the two new options.
  - Tests listed in §10.
- Not doing:
  - Any change to bot or advice decisions, style data files or golden spots.
  - Making TAG beat five Maniacs (REQ-030.2): moved to TASK-6.32 (Q-3, option B). No test asserts a Maniac pass.
  - A per-seat list anywhere in the app UI or session line-ups (`Custom` line-ups are TASK-6.7's).
  - Pooling in the million tool's default or `--lineups` modes; only `--strength` pools.
  - A `schedule:` trigger on any workflow (D-4).
  - Running the 100,000-hand runs in `npm test` or on push (standing user rule: speed/scale runs are opt-in slow).
  - Any change to the default playtest report lines, the preset `--lineup` error text, or `--styles` with presets.
- Scope budget: files=12, lines=900

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | A `--lineup` value is a per-seat list when it contains a comma or is exactly one of the four tokens; any other value keeps the preset error `Error: --lineup must be mixed, tough or soft.` | yes | Keeps the locked TASK-6.6 AC#7 test (`tests/playtest/lineup.acceptance.test.ts:79-96`: `loose`, `Tough`, `custom`, `''` → preset error) green, while `--lineup tag` gets the list error with the seat count. | Treat every non-preset value as a list |
| A-2 | Per-seat list seats: seat 1 is the user seat (kind `user`, plays `seededTagPolicy`, never replaced, reported as `Bot: User, TAG, seat 1, …`); seat k+1 is bot k named `BOT_NAMES[k-1]` with the listed style, the same names `seatLineUp(preset, size, 1)` gives (`src/bots/lineup.ts:60-85`). | yes | One unbroken TAG row per run is exactly what AC#1–2 and the Maniac report read; names match presets so reports look alike. | Every seat a bot (seat 1 then splits into rows on each bust) |
| A-3 | The CLI echo of a list is the list text itself: `Options: … --lineup tag,maniac,…`, `Line-up: tag,maniac,…, seat 1 plays the user, seat 2 Ava (Maniac), …`, and the violation block's Replay line ends ` --lineup <list>`. Replay mode accepts the list. `--styles` together with a list is rejected with `Error: --styles is only valid with a --lineup preset, not a per-seat list.` | yes | Reuses `lineUpLines` / `lineUpOption` (`src/playtest/cli.ts:265-266, 350-355`) unchanged, and keeps every printed Replay command runnable (REQ-062.2). | Disallow lists in replay mode |
| A-4 | Cross-shard pooling reads each shard's `Bot:` rows (2-decimal BB/100 and CI) and rebuilds each row's tally: n = hands, mean = BB/100, sample SD = ((upper − lower) / 2) × √n / 1.96 (0 when the CI is `n/a`), M2 = SD² × (n − 1), all on the BB/100 scale. Rows are merged per (line-up, style) with `mergeTally`. The pooled values therefore match an exact per-hand pool to within about ±0.01 BB/100. | yes | Shards are separate processes and stdout is their only channel; adding a raw-tally line would change the report every locked test reads. | Add an exact `Bot tally:` line to every playtest report |
| A-5 | Pooling a style with several seats treats every (bot, hand) result as one observation. That is exact for TAG (one seat per table) and an approximation for the weaker styles (five seats in one hand are correlated). The verdict uses TAG only. | yes | The pass rule (REQ-030) is about TAG alone; the other styles' pooled rows are informative. | Pool weaker styles per seat |
| A-6 | `--strength` plan: total hands T (default 300,000; allowed 6 to 1,000,000,000) are split over the line-ups calling-station, maniac, rock in that order, floor(T/3) each, leftovers one each to the earliest line-ups. A line-up with L hands gets ceil(L / 100,000) shards, split evenly with leftovers one each to its earliest shards. Its j-th shard uses seed 42 + (j − 1), size 6, cash. Shards are numbered line-up-major from 1. Default T therefore runs exactly the AC#1 and AC#2 commands plus the same command with five Maniacs. | yes | Reuses the AC seed so the CI job and the ACs are the same runs; 100,000 per shard keeps one shard ≈ the REQ-030 sample. | Seeds 1000000 + 100 × (p + 4) + j like `--lineups` |
| A-7 | `--strength` cannot be combined with `--lineups`: `Error: --strength cannot be combined with --lineups.`; a bad `--hands` with `--strength` gives `Error: --hands must be a whole number from 6 to 1000000000 with --strength.`; a repeated flag gives `Error: --strength given more than once.` | yes | Mirrors the existing `--lineups` errors (`src/playtest/shards.ts:285-316`). | — |
| A-8 | A strength verdict is FAIL when TAG's pooled lower bound is ≤ 0, `n/a`, or TAG has no parsed row (e.g. every shard of that line-up failed). `Result: PASS` needs every shard passed and all three verdicts PASS; exit 0 only then, 1 otherwise. | yes | REQ-030 fit criterion: "each report TAG's lower 95% bound above 0". | — |

## 3. Current system
- Playtest CLI `src/playtest/cli.ts`:
  - `parseArgs` (`:112-224`) parses `--lineup` via `LINE_UPS` (`:78-82`) and errors `'Error: --lineup must be mixed,
    tough or soft.'` (`:165-167`); `--styles` slugs via `STYLE_SLUGS` (`:84-89`), which already maps the four tokens
    `tag`, `calling-station`, `maniac`, `rock` to `StyleName`s. `size` is parsed at `:169` and checked per mode
    (`:182` replay, `:217` run).
  - `main` (`:359-449`): the header's `Options:` line uses `lineUpOption(lineUpName)`; `table()` adds the
    `Line-up:` line from `seatsAt(size, styles)` (`:379-385`); `Bots replaced:` is printed when a preset is given in
    cash (`:422`); replay mode builds `seatStylesPolicyFactory(seats)` (`:436-440`).
  - Error exit 2 prints `${message}\n${USAGE}` to stderr (`:367-370`); nothing is played.
- Runner `src/playtest/runner.ts`: `PlaytestOptions.lineUp` (`:65-78`); `runPlaytest` seats `seatLineUp(lineUp,
  size, 1)` (`:356`), uses `seatStylesPolicyFactory(seats)` per hand (`:365-368`), and replaces busted bots with the
  same style in cash when `seats !== undefined && lineUp !== undefined && rules.rebuy` (`:387-396`).
- Policies `src/playtest/policy.ts:44-53`: user seat → `seededTagPolicy`; bot → `decideStyle` (`src/bots/decide.ts:10-15`).
- Win rates `src/playtest/winrate.ts`: `Tally`/`addResult` (Welford, `:4-18`), `winRateOfTally` (`:29-35`),
  `BotResults` names the user seat `User`, style `TAG` (`:70-76`), `formatBotResults` row format (`:113-119`):
  `Bot: <name>, <style>, seat <n>, <hands> hands, <bb> BB/100, 95% CI <lo> to <hi>|n/a`.
- Million tool `src/playtest/shards.ts`: `Shard` (`:14-22`), `planLineUpShards` (`:73-91`), `shardArgs` (`:93-103`),
  `checkReport` requires exactly one `Options: ${shardArgs}` line and `Hands played: H` (`:128-154`),
  `formatMillionReport` (`:202-237`), `parseMillionArgs` (`:274-317`), `millionMain` (`:320-339`); process entry
  `tools/playtest/million.ts` runs one child per shard with `os.availableParallelism()` concurrency.
- Workflows: `.github/workflows/style-bands.yml` is the on-demand 100k pattern (dispatch only, 60-minute limit),
  pinned by `tests/ci/style-bands-workflow.acceptance.test.ts`; `million*.yml` likewise. `ci.yml` has a nightly
  `schedule` but every job is `if: github.event_name != 'schedule'` (`.github/workflows/ci.yml:6-7, 19, 91`).
- Tests: Vitest (`vite.config.ts`), `npm test` = `vitest run --coverage`; slow tests use
  `it.runIf(process.env.TLH_SLOW_TESTS === '1')` and are listed in `package.json` `test:slow`
  (e.g. `tests/bots/style-bands.acceptance.test.ts:13, 99-108`). Golden spots: `tests/golden/*`.
- Pinned texts that must stay: `tests/playtest/check-advice.acceptance.test.ts:206` (USAGE line 1 ends
  ` [--check-styles] [--check-advice]`), `tests/playtest/lineup.acceptance.test.ts:85` (preset error prefix).
  `tests/playtest/cli.test.ts:111-118, 629` pins the whole USAGE and is a unit test: update it.
- Existing code to reuse:
  - `src/playtest/cli.ts` `STYLE_SLUGS`, `styleSlug`, `lineUpLines`, `lineUpOption` → token mapping and echo.
  - `src/bots/lineup.ts` `BOT_NAMES`, `seatLineUp` → names for `seatStyleList`.
  - `src/playtest/policy.ts` `seatStylesPolicyFactory` → per-seat policies (no new policy code).
  - `src/playtest/winrate.ts` `Tally`, `newTally`, `winRateOfTally`, `formatBotResults`'s `fixed` rounding → pooled rows.
  - `src/playtest/shards.ts` `runShards`, `readShard`, `combineShards` → unchanged shard running and checks.
  - `tests/playtest/bot-results.acceptance.test.ts:19-20` `ROW` regex → row parsing in tests.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Seat 1 of a per-seat list must be `tag` (it plays the user). | Any style at seat 1 as a bot | REQ-030 tables are always TAG at seat 1; keeps one TAG row and the user-seat model. | yes | Approved by Q-1 |
| D-2 | Exact CLI texts in §5 (list error, `--styles` error, USAGE lines, million strength lines). | Shorter messages | User-visible tool text and public CLI interface. | yes | Approved by Q-2 |
| D-3 | Pooling lives in a new `npm run playtest:million -- --strength` mode, which is also the CI job and the only pass/fail check of the lower bound. `npm run playtest` itself still exits 0 on a negative TAG rate. | A `--check-strength` flag on `npm run playtest` | One mode covers AC#4, DoD#1 and the pass rule; the single-run report is unchanged. | yes | Approved by Q-2 |
| D-4 | `.github/workflows/tag-strength.yml` runs on `workflow_dispatch` only, like `style-bands.yml`. | Add `schedule:` nightly | A nightly run spends Actions minutes every day (spend decision); every heavy run in the repo is on-demand. | yes | Approved by Q-4 |
| D-5 | The Maniac run fails (§9). Its pass bar (old AC#2, REQ-030.2) moved to TASK-6.32; this task still runs and reports the Maniac table in `--strength` (FAIL today, so exit 1) and records the result. No bot/advice tuning here. | Tune in-task; revise REQ-030.2 | Tuning touches shared advice, all bots, bands and golden spots | yes | Approved by Q-3 (option B) |

## 5. Design

### Files to create / modify
- `src/bots/lineup.ts` — add `seatStyleList`.
- `src/playtest/runner.ts` — `PlaytestOptions.seatStyles`; seat it like a preset.
- `src/playtest/cli.ts` — per-seat list parsing, validation, echo, replay, USAGE.
- `src/playtest/winrate.ts` — `mergeTally`.
- `src/playtest/shards.ts` — `--strength` mode, plan, row parsing, pooling, report.
- `.github/workflows/tag-strength.yml` — on-demand strength job.
- `package.json` — add the slow test to `test:slow`.
- `README.md` — document `--lineup` lists and `playtest:million -- --strength`.
- `tests/playtest/lineup-list.acceptance.test.ts` — AC#3 and list runs (fast).
- `tests/playtest/million-strength.acceptance.test.ts` — AC#4 pooling and verdicts (fast, fake shard runner).
- `tests/playtest/tag-strength.acceptance.test.ts` — AC#1 and AC#2 (slow, opt-in; no Maniac test).
- `tests/ci/tag-strength-workflow.acceptance.test.ts` — DoD#1 workflow shape.
- `tests/playtest/cli.test.ts`, `tests/playtest/shards.test.ts`, `tests/playtest/winrate.test.ts`,
  `tests/bots/lineup.test.ts` — unit cases (existing files, unlocked).

### Components, interfaces and data
- `seatStyleList(styles: readonly StyleName[]): readonly LineUpSeat[]` (`src/bots/lineup.ts`): `styles` are seats
  2..n (n = styles.length + 1). Returns seat 1 `{seat: 1, kind: 'user', style: null, name: null}` and seat k+1
  `{seat: k+1, kind: 'bot', style: styles[k-1], name: BOT_NAMES[k-1]}`. Throws `RangeError('A per-seat line-up
  needs 1 to 9 bot styles')` when styles.length is not 1..9.
- `PlaytestOptions.seatStyles?: readonly StyleName[]` (`src/playtest/runner.ts`): when given (and `lineUp` is not),
  `runPlaytest` uses `seatStyleList(seatStyles)` as its starting seats and replaces busted bots in cash exactly as
  for a preset (the replacement condition becomes `seats !== undefined && rules.rebuy`). Throws `RangeError` if both
  `lineUp` and `seatStyles` are given, or if `seatStyles.length !== size - 1`.
- `ParsedArgs` (`src/playtest/cli.ts`): run `options` carries `seatStyles` for a list (no `lineUp`); replay carries
  `seatStyles` likewise. Existing `parseArgs` results for presets are unchanged (`cli.test.ts:505-519` stays green).
- `mergeTally(a: Tally, b: Tally): Tally` (`src/playtest/winrate.ts`): returns a new tally:
  n = a.n + b.n; δ = b.mean − a.mean; mean = a.mean + δ·b.n/n; m2 = a.m2 + b.m2 + δ²·a.n·b.n/n. Either empty →
  the other (copied). Inputs not mutated.
- `src/playtest/shards.ts`:
  - `StrengthLineUp = 'tag,calling-station,calling-station,calling-station,calling-station,calling-station' |
    'tag,maniac,…' | 'tag,rock,…'`; `STRENGTH_LINE_UPS` in that order; `Shard.lineUp?: ShardLineUp | StrengthLineUp`.
  - `MillionArgs` run: `{kind: 'run', hands, lineUps: boolean, strength: boolean}`; default hands 300,000 with
    `--strength`. Existing `parseMillionArgs` results gain `strength: false` (update `shards.test.ts`).
  - `planStrengthShards(totalHands: number): Shard[]` per A-6; RangeError outside 6..1e9.
  - `parseBotRows(stdout: string): {style: StyleName, hands: number, tally: Tally}[]` per A-4, ignoring malformed
    lines.
  - `poolStrength(results: readonly ShardResult[]): {lineUp, style, rate: WinRate}[]` over shards with
    `problem === null`, styles in order TAG, Calling station, Maniac, Rock, only styles that appear.
  - `formatMillionReport` in strength mode prints the strength Plan line, the shard sections unchanged, then the
    combined report with the pooled and verdict lines; `millionMain` exits per A-8.

### Rules and algorithms
- List validation (both modes), after `size` is valid: tokens = value.split(','); valid iff every token is an own
  key of `STYLE_SLUGS`, tokens.length === size, and tokens[0] === 'tag'. Otherwise error (exact text, D-2):
  `Error: --lineup with one style per seat needs exactly <size> styles for --size <size>, comma-separated, each tag,
  calling-station, maniac or rock, starting with tag for seat 1 (the user).`
  - `--lineup tag,maniac,maniac --size 6` → that error with `6`; `--lineup tag,joker,rock --size 3` → same error with
    `3`; `--lineup maniac,maniac --size 2` → same error (seat 1 not tag); `--lineup tag --size 2` → same error.
  - An invalid `--size` with a list → the existing `SIZE_ERROR`.
- USAGE (D-2): in lines 1 and 2, `[--lineup <mixed|tough|soft>]` becomes
  `[--lineup <mixed|tough|soft|style of each seat, comma-separated: tag|calling-station|maniac|rock>]`; line 4
  becomes `--lineup: seat 1 plays the user (TAG) and seats 2 and up play the preset's styles, or the listed style
  of each seat (seat 1 must be tag); without it every seat plays TAG`. Line 1 still ends
  ` [--check-styles] [--check-advice]`.
- Million strength texts (D-2):
  - USAGE line 1: `Usage: npm run playtest:million -- [--hands <9-1000000000>] [--lineups | --strength]`; new line:
    `--strength: TAG against five Calling stations, five Maniacs and five Rocks at table size 6 (300000 hands by
    default, 6 or more), at most 100000 hands per shard, seeds 42 up within each line-up; fails unless TAG's pooled
    lower 95% bound is above 0 BB/100 at every table`.
  - Plan line: `Plan: <T> cash hands over TAG against five Calling stations, five Maniacs and five Rocks at table
    size 6 in <k> shards, seeds 42 up within each line-up`.
  - After `Hands played: <n>` in the combined report, per line-up in order: one
    `Pooled for line-up <list>: <style>, <hands> hands, <bb> BB/100, 95% CI <lo> to <hi>` line per style (values via
    `winRateOfTally` and the same 2-decimal `fixed` rounding as `formatBotResults`, `n/a` CI below 2 hands), then
    `TAG strength for line-up <list>: lower 95% bound <lo> BB/100, PASS` (or `FAIL`; `n/a` when no interval).
  - Worked example (fake shards, `--strength --hands 600000` → 6 shards of 100,000): calling-station shards report
    TAG `4.00 BB/100, 95% CI 3.00 to 5.00` and `6.00 BB/100, 95% CI 5.00 to 7.00` →
    `Pooled for line-up tag,calling-station,…: TAG, 200000 hands, 5.00 BB/100, 95% CI 4.29 to 5.71` and
    `TAG strength … lower 95% bound 4.29 BB/100, PASS`. Calling-station rows `500000 hands, -1.00 BB/100, 95% CI
    -2.00 to 0.00` and `500000 hands, -1.20 BB/100, 95% CI -2.20 to -0.20` pool to `1000000 hands, -1.10 BB/100,
    95% CI -1.81 to -0.39`.

### Error handling and configuration
- All new CLI errors exit 2, print `<message>\n<USAGE>` to stderr, nothing to stdout, and play no hand.
- Strength-mode shard failures reuse `readShard`'s problems; their rows are not pooled.

## 6. Behaviour specification

### SPEC-01: TAG beats five Calling stations at seed 42
- Verifies: AC#1, DoD#2
- Behaviour: Given `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,calling-station,calling-station,calling-station,calling-station,calling-station`, When it completes, Then it exits 0, prints `Hands played: 100000` and `Invariant violations: 0`, and its `Bot: User, TAG, seat 1, 100000 hands, …` row has a lower 95% bound > 0.
- Verification: acceptance `tests/playtest/tag-strength.acceptance.test.ts::TAG's lower 95% bound is above 0 against five Calling stations` (opt-in slow, TLH_SLOW_TESTS=1)

### SPEC-03: TAG beats five Rocks at seed 42
(SPEC-02, the five-Maniac pass, was removed: that bar moved to TASK-6.32.)
- Verifies: AC#2, DoD#2
- Behaviour: Given the same command with `--lineup tag,rock,rock,rock,rock,rock`, When it completes, Then as SPEC-01 for the TAG row.
- Verification: acceptance `tests/playtest/tag-strength.acceptance.test.ts::TAG's lower 95% bound is above 0 against five Rocks` (opt-in slow)

### SPEC-04: A per-seat list seats those styles
- Verifies: AC#1, AC#2, AC#3
- Behaviour: Given `npm run playtest -- --hands 300 --size 6 --seed 42 --lineup tag,maniac,rock,calling-station,maniac,tag`, When it runs, Then it exits 0, prints `Options: --hands 300 --seed 42 --size 6 --lineup tag,maniac,rock,calling-station,maniac,tag` and `Line-up: tag,maniac,rock,calling-station,maniac,tag, seat 1 plays the user, seat 2 Ava (Maniac), seat 3 Ben (Rock), seat 4 Cal (Calling station), seat 5 Dee (Maniac), seat 6 Eli (TAG)`, one `Bot: User, TAG, seat 1, 300 hands, …` row, every other row's style equals its seat's listed style, a `Bots replaced: <n>` line, and two runs give identical stdout.
- Verification: acceptance `tests/playtest/lineup-list.acceptance.test.ts::a per-seat list seats each listed style with preset names`

### SPEC-05: Bad tokens and wrong seat counts are rejected without playing
- Verifies: AC#3, DoD#2
- Behaviour: Given `--lineup` values `tag,joker,rock,rock,rock,rock` (size 6), `tag,maniac,maniac` (size 6), `tag,rock,rock,rock,rock,rock,rock` (size 6), `tag,TAG` (size 2), `tag` (size 2) and `rock,rock,rock` (`--size 3`), When the playtest starts, Then each exits 2 with stderr starting `Error: --lineup with one style per seat needs exactly <size> styles for --size <size>,` and containing `tag`, `calling-station`, `maniac`, `rock` and the expected size, stdout without `Hands played:`. The same values with `--replay-code <valid>` are rejected the same way.
- Verification: acceptance `tests/playtest/lineup-list.acceptance.test.ts::an unknown token or a wrong seat count prints the tokens and seat count and exits non-zero`

### SPEC-06: Preset values and errors are unchanged
- Verifies: AC#3
- Behaviour: Given `--lineup loose`, `Tough`, `custom`, `''`, `toString`, When parsed, Then the error is still `Error: --lineup must be mixed, tough or soft.`; `parseArgs` results for `--lineup mixed|tough|soft` are unchanged; USAGE line 1 still ends ` [--check-styles] [--check-advice]`.
- Verification: unit `tests/playtest/cli.test.ts::per-seat lists leave preset parsing and errors unchanged`

### SPEC-07: Per-seat lists in replay mode and with --styles
- Verifies: AC#3
- Behaviour: Given `--replay-code <c> --size 3 --lineup tag,maniac,rock`, When run, Then it replays with seat 2 Maniac and seat 3 Rock and echoes `--lineup tag,maniac,rock`; given `--lineup tag,maniac,rock --styles maniac,rock` with `--replay-code`, Then exit 2 with `Error: --styles is only valid with a --lineup preset, not a per-seat list.`; a violation block in a list run ends its Replay line with ` --lineup <list>`.
- Verification: unit `tests/playtest/cli.test.ts::per-seat lists in replay mode and the Replay line`

### SPEC-08: Runner and seat builder
- Verifies: AC#3
- Behaviour: Given `seatStyleList(['Maniac','Rock'])`, Then seats `[{1,user,null,null},{2,bot,Maniac,Ava},{3,bot,Rock,Ben}]`; `[]` and 10 styles throw RangeError. Given `runPlaytest({hands: 50, seed: 3, size: 3, seatStyles: ['Maniac','Maniac']})`, Then every hand's `lineUp` styles are `[null,'Maniac','Maniac']`, busted bots are replaced with Maniacs, and the hands equal those of `lineUp`-free seams `makePolicy: seatStylesPolicyFactory(seatStyleList([...]))` for the same seed. Both `lineUp` and `seatStyles`, or a length ≠ size − 1, throw RangeError.
- Verification: unit `tests/bots/lineup.test.ts::seatStyleList builds user and bot seats` and `tests/playtest/runner.test.ts::seatStyles seats and replaces like a preset`

### SPEC-09: Strength shards pool each style across shards
- Verifies: AC#4, DoD#2
- Behaviour: Given `millionMain(['--strength', '--hands', '600000'], io, fakeRunner, 2)` where the fake runner returns a valid report per shard (Options line = `shardArgs`, `Hands played: 100000`, `Invariant violations: 0`, exit 0) with the §5 worked-example rows, When the combined report is printed, Then it contains the plan line with `in 6 shards`, the per-shard sections, `Pooled for line-up tag,calling-station,…: TAG, 200000 hands, 5.00 BB/100, 95% CI 4.29 to 5.71`, `… Calling station, 1000000 hands, -1.10 BB/100, 95% CI -1.81 to -0.39`, one TAG strength line per line-up with PASS, `Result: PASS`, and exit 0.
- Verification: acceptance `tests/playtest/million-strength.acceptance.test.ts::the combined report pools each style's BB/100 and CI across shards`

### SPEC-10: Pooled values match real per-hand results
- Verifies: AC#4
- Behaviour: Given two real in-process playtests (`--hands 400 --size 6 --lineup tag,rock,rock,rock,rock,rock` at seeds 42 and 43) read as shards with `readShard`, When `poolStrength` pools them, Then TAG's pooled hands = 800 and BB/100, lower and upper are each within 0.02 of an exact Welford tally over all 800 of seat 1's per-hand results (from `runPlaytest` `onHand`).
- Verification: acceptance `tests/playtest/million-strength.acceptance.test.ts::pooling matches an exact tally of the shards' hands`

### SPEC-11: Strength verdicts fail the run
- Verifies: AC#4, AC#1, AC#2
- Behaviour: Given fake shards where the maniac line-up's TAG rows pool to a lower bound ≤ 0 (e.g. `0.50 BB/100, 95% CI -0.50 to 1.50`), When the report is printed, Then that line-up's TAG strength line ends `FAIL`, `Result: FAIL`, exit 1. Given a line-up whose only shard crashed (code null), Then its TAG strength line is `lower 95% bound n/a BB/100, FAIL` and exit 1.
- Verification: acceptance `tests/playtest/million-strength.acceptance.test.ts::a TAG lower bound at or below 0 or a missing TAG row fails the run`

### SPEC-12: Strength argument parsing and plan
- Verifies: AC#4
- Behaviour: `parseMillionArgs(['--strength'])` → `{kind:'run', hands: 300000, lineUps: false, strength: true}`; `--hands 5 --strength` → the A-7 hands error; `--strength --lineups` → combine error; repeated `--strength` → repeated error; `--help --strength` → help-combine error. `planStrengthShards(300000)` → 3 shards (index 1–3), each `hands 100000, seed 42, size 6`, line-ups calling-station, maniac, rock; `planStrengthShards(1000000)` → 12 shards, calling-station `83334, 83334, 83333, 83333` at seeds 42–45; maniac and rock `83334, 83333, 83333, 83333`; `planStrengthShards(6)` → 3 shards of 2. `shardArgs` of a strength shard = `--hands H --seed S --size 6 --lineup <list>`. Default and `--lineups` modes are unchanged.
- Verification: unit `tests/playtest/shards.test.ts::--strength parsing and the strength shard plan`

### SPEC-13: Row parsing and tally merge
- Verifies: AC#4
- Behaviour: `parseBotRows` reads `Bot: User, TAG, seat 1, 100000 hands, 5.54 BB/100, 95% CI 5.03 to 6.04` into style TAG, n 100000 and the A-4 tally; an `n/a` row gives m2 0; malformed lines are ignored. `mergeTally` of a and b equals the Welford tally of the concatenated inputs (fast-check, 1e-9 relative); empty + x = x; inputs unchanged.
- Verification: unit `tests/playtest/winrate.test.ts::mergeTally equals one tally of both inputs` and `tests/playtest/shards.test.ts::parseBotRows rebuilds tallies from Bot rows`

### SPEC-14: On-demand strength workflow and recorded results
- Verifies: DoD#1
- Behaviour: Given `.github/workflows/tag-strength.yml`, Then it triggers on `workflow_dispatch` only (no schedule, push or pull_request), has `permissions: contents: read`, one job `tag-strength` on `ubuntu-24.04` with `timeout-minutes: 90`, the same pinned checkout and setup-node actions as `ci.yml`, `node-version-file: .nvmrc`, exactly one run step `npm run playtest:million -- --strength`, and no `continue-on-error`, `|| true` or `if:`. The README lists it and says the run exits 1 while the Maniac table fails (TASK-6.32). The docs stage records the three seed-42 TAG rows (BB/100, CI, PASS/FAIL) in the story notes, the Maniac row as FAIL.
- Verification: acceptance `tests/ci/tag-strength-workflow.acceptance.test.ts::the TAG-strength workflow runs the three strength tables on manual dispatch only`

### SPEC-15: Slow test is opt-in and listed
- Verifies: DoD#2, DoD#3
- Behaviour: Given `npm test` without `TLH_SLOW_TESTS=1`, Then the two 100k tests (Calling stations, Rocks) are skipped; the file has no Maniac test; `package.json` `test:slow` names `tests/playtest/tag-strength.acceptance.test.ts`; with `TLH_SLOW_TESTS=1` the two runs are started concurrently (async child processes) with a 1,800,000 ms timeout each.
- Verification: unit `tests/playtest/tag-strength.acceptance.test.ts::the strength runs are opt-in and listed in test:slow`

### SPEC-16: Quality gates, golden spots, coverage and invariants
- Verifies: DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#11
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors; the golden-spot suite (`tests/golden/`) passes 100%; coverage thresholds hold (`vite.config.ts` thresholds unchanged); `src/bots`, `src/playtest` import nothing from `src/ui` or browser-only code; `npm run playtest -- --hands 10000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac` reports `Invariant violations: 0`; CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run playtest -- --hands 10000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac`

### SPEC-17: Not-applicable DoD items and docs
- Verifies: DoD#8, DoD#9, DoD#10, DoD#12, DoD#13
- Behaviour: No screen or dialog is added or changed (DoD#8, #13 N/A); no network request is added (`src/playtest`, `src/bots` contain no `fetch(`, `XMLHttpRequest` or `WebSocket`); no strategy content changes (DoD#10 N/A; tuning is TASK-6.32); the story doc is published to Backlog.md with the measured results (DoD#12).
- Verification: manual `grep -rn "fetch(\|XMLHttpRequest\|WebSocket" src/playtest src/bots` finds nothing; the docs stage publishes the story doc

## 7. Edge cases
- Empty / boundary: `--lineup tag` / one-token list (SPEC-05); size 2 list `tag,rock` valid (SPEC-04 style, covered in
  SPEC-05's `tag,TAG` neighbour and SPEC-08); size 10 list → seats 2–10 named Ava…Ivy (SPEC-08 builder with 9
  styles); `--strength --hands 6` (SPEC-12); a shard with 1 hand cannot occur (minimum 2 per shard at T = 6).
- Invalid input: unknown / case-different token (`TAG`), empty token (`tag,,rock`), trailing comma (`tag,rock,`),
  seat 1 not tag, prototype key (`tag,toString`) → list error (SPEC-05; unit cases in `cli.test.ts`).
- Duplicates: repeated `--lineup` / `--strength` (existing / SPEC-12).
- Interruption / dependency failure: a crashed or killed shard (SPEC-11).
- Concurrency: shards are independent processes; results are ordered by index (`runShards`, unchanged).
- Permissions: N/A — no file or network access is added.

## 8. Security considerations
- Trust boundary: command-line arguments only; tokens are matched with `Object.hasOwn(STYLE_SLUGS, …)`, so
  prototype keys are rejected (SPEC-05 edge). Shard stdout is the project's own child output, parsed with anchored
  regexes; malformed rows are ignored and cannot inject options.
- Authn/authz, secrets, sensitive data: N/A. New dependencies: none. Randomness: unchanged seeded bot randomness
  (`botRandom(botDecisionSeed(...))`); fairness is not affected.
- Workflow: `permissions: contents: read`, pinned action SHAs copied from `ci.yml`.

## 9. Non-functional
- Measured during spec research (this machine, seed 42, 100,000 6-max hands each, results identical to the
  per-seat lists this spec adds — same seats, styles, names and policies, run through `runPlaytest` with
  `seatStylesPolicyFactory`):
  - Rocks: TAG 5.54 BB/100, 95% CI 5.03 to 6.04 — PASS; 0 violations; 32 s.
  - Maniacs: TAG -3.85 BB/100, 95% CI -5.08 to -2.61 — FAIL; 0 violations; 281 s.
  - Calling stations: not yet measured (the 100,000-hand run was stopped unfinished). A 2,000-hand smoke run gave
    TAG +17.31 BB/100, lower bound +7.69. The build/judge stage must run the AC#1 100,000-hand command (opt-in,
    `TLH_SLOW_TESTS=1` or directly) and record the result; if it fails, stop and report rather than tune.
- Maniac-table diagnosis (10,000 hands, seed 42, TAG -2.46 BB/100): TAG folds preflop in 89% of hands (blinds
  -12.1 BB/100), wins +21.8 BB/100 at showdown, and loses -7.8 / -4.2 BB/100 folding on the turn / river. It folds
  48% of the time facing a turn bet. The cause: the action-range model (`src/advice/ranges.ts:62-67` `KEEP`) drops
  air from a bettor's range, so the advice reads a Maniac's bets as strong. REQ-029.2 forbids bots from using
  observed stats, so any fix has to change the shared advice rules.
- Lever experiment (scratch only, 10,000 hands, seed 42, same decks): `KEEP.bet` keeps every class → TAG -0.18;
  `KEEP.bet` keeps every class and `KEEP.raise` adds `pair` → TAG +2.01 (+4.5 over baseline). That is not enough on its own to
  clear the 100,000-hand lower bound, which needs about +5. It also changes user advice, the Maniac/Station/Rock
  bots (they start from the advice) and probably golden spots (not checked).
- Run time: the Calling-station table is the slowest (≈ 17 s per 2,000 hands here, so ≈ 14 min per 100,000); with 3
  shards in parallel the default `--strength` run takes about as long as that table. GitHub's ubuntu-24.04 runner is
  slower, hence `timeout-minutes: 90`. REQ-062.5 (≤ 60 minutes per 100,000 6-max hands) holds.
- Determinism: same arguments → byte-identical stdout (REQ-062.4), checked in SPEC-04.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,calling-station,calling-station,calling-station,calling-station,calling-station`
- New tests (path → SPEC ids):
  - `tests/playtest/tag-strength.acceptance.test.ts` → SPEC-01, SPEC-03 (opt-in slow), SPEC-15.
  - `tests/playtest/lineup-list.acceptance.test.ts` → SPEC-04, SPEC-05 (fast: ≤ 300 hands, ≤ 14 spawns).
  - `tests/playtest/million-strength.acceptance.test.ts` → SPEC-09, SPEC-10, SPEC-11 (fast: fake runner; SPEC-10
    plays 800 Rock-table hands in process).
  - `tests/ci/tag-strength-workflow.acceptance.test.ts` → SPEC-14.
  - Unit additions: `tests/playtest/cli.test.ts` (SPEC-06, SPEC-07), `tests/bots/lineup.test.ts` and
    `tests/playtest/runner.test.ts` (SPEC-08), `tests/playtest/shards.test.ts` (SPEC-12, SPEC-13),
    `tests/playtest/winrate.test.ts` (SPEC-13).
- End-to-end scenario for the Judge:
  1. `npm run playtest -- --lineup tag,joker,rock,rock,rock,rock` → exit 2, the list error naming the four tokens
     and `6`; `npm run playtest -- --size 4 --lineup tag,rock` → the same error with `4`.
  2. `npm run playtest -- --hands 2000 --size 6 --seed 42 --lineup tag,rock,rock,rock,rock,rock` → exit 0, `Line-up:`
     line with five Rocks, `Bot: User, TAG, seat 1, 2000 hands, …`.
  3. `npm run playtest:million -- --strength` (opt-in, long) → three shard sections (the AC#1 and AC#2 commands
     and the five-Maniac command), pooled lines, `TAG strength … PASS` for Calling stations and Rocks, `FAIL` for
     Maniacs, `Result: FAIL`, exit 1 (expected until TASK-6.32). Record all three TAG rows.
  4. `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-strength.acceptance.test.ts` → two passes (this is the
     first measurement of the Calling-station 100k run).

## 11. Open questions
- None. Q-1..Q-4 answered (recommended options) in `doit/TASK-6.12/qa.md`.

## 12. Clarifications log
See `doit/TASK-6.12/qa.md`.
