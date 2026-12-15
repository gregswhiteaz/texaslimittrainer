# Spec: TASK-16.16 — Bots bluff in every game type and table size

Status: READY (approved 2026-12-15; no ask items — autopilot)
Task: TASK-16.16 · Parent/epic: TASK-16 · Requirements: REQ-110 (REQ-110.10) · Dream: bot-bluffing

## 1. Summary
The TAG bluff rules (TASK-16.1/16.3/16.4) and the playtest CLI's `Bluffs:` lines (TASK-16.6) already exist. This
story proves REQ-110.10: in seeded Mixed playtests, bots bluff in cash and Sit & Go at every table size from 2 to
10, and there is no way to turn bluffing off (no setting, no Settings control, and the bluff rules can't reach the
settings). This is a test-only story. It changes no `src/` file and adds two acceptance tests plus one entry in the
`test:slow` list.

## 2. Scope
- In scope:
  - New acceptance test `tests/playtest/bluff-everywhere.acceptance.test.ts` (AC#1, AC#2, DoD#4). It runs the CLI
    `main` in-process with the AC's exact flags at sizes 2..10 for `cash` and `sng`. The 5,000-hand runs are in the
    opt-in slow group, and the normal suite runs the same flags with `--hands 300` (D-1).
  - New acceptance test `tests/ui/bluff-always-on.acceptance.test.tsx` (AC#3): settings store, Settings screen, and
    the import closure of the bluff rules.
  - `package.json`: add `tests/playtest/bluff-everywhere.acceptance.test.ts` to the end of the `test:slow` file list
    (the established pattern, e.g. `tests/bots/fixed-styles.acceptance.test.ts:222-231`).
  - Record the 18 five-thousand-hand bluff counts (§3 table, re-run once at build time) in the build log and story
    document.
- Not doing:
  - Any change under `src/`: no bot, advice, engine, settings, storage or UI change. No tuning.
  - Bluff rules for Maniac, Rock or Calling station (later stories), or bands or pass bars on bluff figures
    (TASK-16.7/16.8/16.9/16.12/16.14).
  - New CLI options, output lines or exit-code rules.
  - Any CI or workflow change, new tooling, or e2e/Playwright journey (no review text is added).
  - Running the Mixed 6-max `--check-styles` 100,000-hand playtest: bot behaviour does not change (DoD#5 N/A, SPEC-05).
  - Editing any locked test. None needs re-pinning (§5).
- Scope budget: files=3, lines=220   (bluff-everywhere test ≈ 110, bluff-always-on test ≈ 100, package.json 1 line
  changed. Build log and story doc are not counted.)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Records at least 1 bot bluff" means that the sum of `continuation-bet bluffs`, `semi-bluffs` and `river bluffs` over all of the run's `Bluffs:` lines is ≥ 1. Any style counts. | yes | The `Bluffs:` lines are the CLI's per-style bluff record (`src/playtest/bluff-check.ts`, TASK-16.6). The AC says "bot bluff", not "TAG bluff". | Require each seated style to bluff. That is impossible until Maniac, Rock and Calling station get rules. |
| A-2 | The normal suite runs the AC's flags with `--hands 300` instead of 5000. The literal 5,000-hand runs are only in `npm run test:slow` (`HANDS = SLOW ? 5_000 : 300`). | yes | 18 × 5,000 hands took about 190 s serially (§3), well over the normal suite budget. 300 hands takes about 0.6 s per run (≈ 11 s for 18), and the latest first bluff at seed 42 is hand 208 (cash, 8 seats). | 500 hands (≈ 18 s, more margin, as in fixed-styles), or 5,000 hands only in slow with no normal-suite check |
| A-3 | Besides exit 0 and the bluff count, each run also checks that `Hands played: <HANDS>` and `Invariant violations: 0` are printed. | yes | This proves the run finished ("When they finish"). Every measured run had 0 violations and exit 0 (§3). | Check the bluff count only |
| A-4 | "The bluff rules read no setting" is checked statically. The relative-import closure of `src/bots/bluff.ts`, `src/bots/tag.ts` and `src/bots/decide.ts` (the rules and the deciders that call them) contains no `src/table/settings.ts`, no `src/storage/**` and no `src/ui/**` file. | yes | Bots get only `PlayerView`, style data and a random generator (`src/playtest/policy.ts:16-30`, `src/bots/bluff.ts:1-5`). A setting could only reach them through an import. Prototype closure: 21 files under `src/advice`, `src/bots`, `src/engine` only. | Run-time spying on `readSettings` during a bot decision |
| A-5 | "No option that turns bot bluffing off" is checked as follows: no `DEFAULT_SETTINGS` key and no `parseSettings` output key matches `/bluff/i` (a stored `botBluffing: false` is dropped), and the server-rendered Settings screen with `DEFAULT_SETTINGS` contains no `/bluff/i` text. The exact key list is not pinned. | yes | Later stories can add unrelated settings without re-pinning this locked test. The in-table Settings overlay renders the same `SettingsContent` (`src/ui/settings/SettingsScreen.tsx:112-136`), so one render covers both. | Pin the exact six keys |

## 3. Current system
- Mixed line-up: bot k gets `MIXED_CYCLE[(k-1) % 4]` = TAG, Calling station, Maniac, Rock (`src/bots/lineup.ts:47-52`).
  Bot 1 (seat 2) is therefore **TAG at every size 2..10**, so every Mixed run seats a TAG bot. At 2 seats the table is
  the user (seat 1, TAG policy) and one TAG bot. User-seat decisions never produce bet records
  (`src/playtest/policy.ts:57-66`), so the bluffs counted are the bots'.
- Cash: a busted bot is replaced by a bot of the same style (`src/playtest/runner.ts:93`). Sng: a busted seat sits out
  and a new sit-and-go starts when one player has all the chips (`src/playtest/runner.ts:405`). Either way the TAG bot
  keeps playing.
- CLI: `main(argv, io, seams?)` (`src/playtest/cli.ts:423-429`) prints one `Bluffs: <style>, continuation-bet bluffs
  N, semi-bluffs N, river bluffs N, …` line per seated style in every run (TASK-16.6). Exit code
  `violations > 0 || !stylesPassed || sngProblems > 0`.
- Settings store: `Settings` / `DEFAULT_SETTINGS` / `parseSettings` (`src/table/settings.ts:12-80`). The fields are
  defaultSpeed, autoOpenReview, showOpponentStyles, fourColourDeck, botBanter and cardBack, and none is about
  bluffing. `parseSettings` builds a new object from the known fields, so unknown fields are dropped (`:71-78`).
  Settings screen: `SettingsScreen` / `SettingsContent` (`src/ui/settings/SettingsScreen.tsx:19-136`), rendered with
  `renderToString` in `tests/ui/settings.acceptance.test.tsx:1-15`.
- Bluff rules import only `../engine/hand`, `../engine/player-view`, `../advice/equity`, `../advice/ranges` and
  `./style` (`src/bots/bluff.ts:1-5`). `src/bots` is a headless folder that lint keeps free of UI/DOM/IndexedDB
  (`tools/lint/headless-boundary.js:7`).
- Slow-test pattern: `const SLOW = process.env.TLH_SLOW_TESTS === '1'`, `it.runIf(SLOW)` or `HANDS = SLOW ? … : …`,
  and the file listed in `package.json` `test:slow`. `tests/bots/fixed-styles.acceptance.test.ts:26-33, 222-231`
  is the closest precedent (5,000 in slow, 500 normal, plus a test that checks the listing).
- Tests: Vitest; `npm test` = `vitest run --coverage`; `*.acceptance.test.*` files are locked after the first green build.
- Spec-time measurement (seed 42, `--lineup mixed --hands 5000`, CLI wall time incl. ≈1 s node start-up; TAG line
  c-bet / semi / river bluffs; every run printed `Hands played: 5000`, `Invariant violations: 0`):

  | Size | cash bluffs (c/s/r) | cash s | sng bluffs (c/s/r) | sng s |
  |---|---|---|---|---|
  | 2 | 498 / 181 / 137 | 9 | 497 / 198 / 137 | 10 |
  | 3 | 162 / 81 / 113 | 9 | 202 / 82 / 111 | 8 |
  | 4 | 88 / 66 / 49 | 9 | 110 / 71 / 47 | 9 |
  | 5 | 78 / 61 / 42 | 9 | 78 / 52 / 42 | 8 |
  | 6 | 144 / 81 / 66 | 9 | 113 / 57 / 55 | 7 |
  | 7 | 105 / 59 / 47 | 16 | 137 / 58 / 57 | 11 |
  | 8 | 55 / 27 / 23 | 13 | 72 / 48 / 38 | 10 |
  | 9 | 46 / 28 / 18 | 13 | 67 / 43 / 38 | 8 |
  | 10 | 65 / 39 / 36 | 13 | 109 / 66 / 33 | 9 |

  At 500 hands in-process (`runPlaytest` with `onBet`), the first bluff came at hands cash 4/7/10/7/18/4/208/97/92 and
  sng 8/6/2/110/9/13/69/96/18 (sizes 2..10). Each 500-hand run took 0.7–1.5 s. Spot runs at 300 hands (cash and sng at
  2, 5, 8, 10) all exited 0.
- Existing code to reuse:
  - `tests/playtest/check-styles.acceptance.test.ts:41-58` → the `capture(argv)` pattern for running `main` in-process
    (copy it; don't import from a test file).
  - `tests/bots/fixed-styles.acceptance.test.ts:222-231` → the "listed in test:slow" check, and `REPO_ROOT` from
    `tests/support/sandbox`.
  - `tests/ui/settings.acceptance.test.tsx:1-15` → `renderToString(<SettingsScreen … />)`.
  - `src/table/settings.ts` → `DEFAULT_SETTINGS`, `parseSettings`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | AC#1/AC#2 run the AC's exact flags through `main` in-process. 5,000 hands only under `TLH_SLOW_TESTS=1`; the normal suite uses 300 hands (A-2). | Call `runPlaytest` directly | The AC names CLI flags, and the `Bluffs:` lines are the user-observable record | no | n/a |
| D-2 | One `it` per (game, size), so a failure names the exact run. Timeout 60 s normal, 180 s slow. | One loop in one `it` | Clear failures; the slowest 5,000-hand run is ≈ 15 s | no | n/a |
| D-3 | The AC#3 test lives in `tests/ui/` as `.tsx` (it renders the Settings screen) | `tests/bots/` | Same place and setup as `tests/ui/settings.acceptance.test.tsx` | no | n/a |

## 5. Design

### Files to create / modify
- `tests/playtest/bluff-everywhere.acceptance.test.ts` — new (SPEC-01, SPEC-02, SPEC-04).
- `tests/ui/bluff-always-on.acceptance.test.tsx` — new (SPEC-03).
- `package.json` — append ` tests/playtest/bluff-everywhere.acceptance.test.ts` to the `test:slow` script.

### Components, interfaces and data
- `bluff-everywhere.acceptance.test.ts`:
  - `const SLOW = process.env.TLH_SLOW_TESTS === '1'; const HANDS = SLOW ? 5_000 : 300;`
  - `capture(argv)` → `{ code, out }` via `main(argv, { out, err })`.
  - `botBluffs(out: string): number`: the sum over every line matching
    `^Bluffs: [^,]+, continuation-bet bluffs (\d+), semi-bluffs (\d+), river bluffs (\d+),` of the three numbers. It
    also asserts that at least one such line exists, so a format change fails loudly instead of counting 0.
  - For `game` in `['cash','sng']`, a `describe` per AC; inside it, for `size` 2..10, an `it(\`${size} seats\`)` that runs
    `['--game', game, '--lineup', 'mixed', '--seed', '42', '--hands', String(HANDS), '--size', String(size)]`.
- `bluff-always-on.acceptance.test.tsx`:
  - `importClosure(roots: string[]): string[]` follows relative `import`/`export … from '…'` specifiers (multi-line
    included; `.ts`/`.tsx` resolution) and returns repo-relative paths. Expected closure today: 21 files, all under
    `src/advice/`, `src/bots/`, `src/engine/` (§3).

### Rules and algorithms
- Worked example: cash, 8 seats, 300 hands → the TAG `Bluffs:` line has ≥ 1 bluff (the first is at hand 208) → sum ≥ 1 → pass.
- Note that `Bluffs:` lines for Calling station, Maniac and Rock currently read 0/0/0. They still count toward the sum
  (A-1), so later stories that add their bluffs can't break this test.

### Locked tests needing re-pin
None. No locked test reads anything this story changes: `src/` is unchanged, and the `test:slow` checks in locked
tests use `startsWith`/`toContain` (`tests/bots/fixed-styles.acceptance.test.ts:227-228`,
`tests/playtest/tag-strength.acceptance.test.ts:72`), so they still hold after an append.

### Error handling and configuration
- No new errors, options or configuration.

## 6. Behaviour specification

### SPEC-01: cash Mixed playtests record a bot bluff at every table size
- Verifies: AC#1, DoD#1
- Behaviour: Given `main(['--game','cash','--lineup','mixed','--seed','42','--hands',HANDS,'--size',n])` for each n
  in 2..10 (HANDS = 5000 under `TLH_SLOW_TESTS=1`, else 300), When each run finishes, Then it exits 0, prints
  `Hands played: <HANDS>` and `Invariant violations: 0`, and the sum of continuation-bet, semi- and river bluffs over
  its `Bluffs:` lines is ≥ 1.
- Verification: acceptance `tests/playtest/bluff-everywhere.acceptance.test.ts::AC#1 cash Mixed playtests record at least 1 bot bluff at every table size from 2 to 10`

### SPEC-02: Sit & Go Mixed playtests record a bot bluff at every table size
- Verifies: AC#2, DoD#1
- Behaviour: As SPEC-01, with `--game sng`.
- Verification: acceptance `tests/playtest/bluff-everywhere.acceptance.test.ts::AC#2 Sit & Go Mixed playtests record at least 1 bot bluff at every table size from 2 to 10`

### SPEC-03: nothing turns bluffing off, and the bluff rules read no setting
- Verifies: AC#3, DoD#1, DoD#7
- Behaviour: Given the settings store and Settings screen, When inspected, Then (a) no key of `DEFAULT_SETTINGS`
  matches `/bluff/i`; (b) `parseSettings({ ...DEFAULT_SETTINGS, botBluffing: false })` returns an object with no
  key matching `/bluff/i`; (c) `renderToString(<SettingsScreen onHome={() => undefined} settings={DEFAULT_SETTINGS} />)`
  contains no match for `/bluff/i`; (d) the relative-import closure of `src/bots/bluff.ts`, `src/bots/tag.ts` and
  `src/bots/decide.ts` is non-empty, includes `src/bots/bluff.ts`, and contains no `src/table/settings.ts`, no path
  under `src/storage/` and no path under `src/ui/`.
- Verification: acceptance `tests/ui/bluff-always-on.acceptance.test.tsx::AC#3 no setting or Settings control turns bot bluffing off and the bluff rules read no setting`

### SPEC-04: the 5,000-hand runs stay in the opt-in slow group
- Verifies: DoD#4
- Behaviour: Given `package.json`, When read, Then `scripts['test:slow']` starts with `TLH_SLOW_TESTS=1 ` and its
  space-separated parts include `tests/playtest/bluff-everywhere.acceptance.test.ts`, `scripts.test` is
  `vitest run --coverage`, and `HANDS` is 5000 exactly when `TLH_SLOW_TESTS === '1'`, else 300.
- Verification: acceptance `tests/playtest/bluff-everywhere.acceptance.test.ts::the 5,000-hand runs are opt-in and listed in test:slow`

### SPEC-05: no product code, bot behaviour, UI or stored format changes
- Verifies: DoD#5, DoD#6, DoD#7
- Behaviour: Given the story branch, When diffed against the base commit, Then nothing under `src/` changed. Bot
  behaviour is unchanged, so the Mixed 6-max `--check-styles` run is not required (the story doc says so). No review
  text is added, so no Playwright/axe test is needed. There are no new network requests and no stored data change.
- Verification: command `git diff --quiet 8e3efdd3 -- src/ && echo unchanged`

### SPEC-06: quality gates, coverage and the slow group pass
- Verifies: DoD#2, DoD#3
- Behaviour: Given the branch, When `npm run lint`, `npm run typecheck` and `npm test` run (golden-spot suite and
  coverage thresholds included), Then all exit 0. When `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts`
  runs, all 19 tests pass.
- Verification: command `npm run lint && npm run typecheck && npm test && TLH_SLOW_TESTS=1 npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts`

### SPEC-07: CI green and story documentation published
- Verifies: DoD#8, DoD#9
- Behaviour: Given the pushed branch, When CI finishes, Then the workflow run is green. The Backlog story document
  records the 18 bluff counts from the slow run and states that DoD#5/#6 are N/A because no bot behaviour or review
  text changed.
- Verification: manual `gh run list --branch doit/TASK-16.16 --limit 1` shows success; `backlog doc list --plain` lists the story document

## 7. Edge cases
- Heads-up (2 seats): the only bot is TAG, and it bluffs (§3). Covered by SPEC-01/02 at n = 2.
- Sparse sizes (8–10 seats, first bluff late): covered by A-2's 300-hand margin; the slow group runs 5,000.
- Sng busts and restarts: the run still reaches `Hands played: <HANDS>`, which SPEC-01/02 check (A-3).
- A format change to `Bluffs:` lines: `botBluffs` fails when no line matches, instead of returning 0.
- Invalid input, concurrency, permissions: N/A (the tests use fixed, valid CLI args).

## 8. Security considerations
N/A. Test-only story: no untrusted input, no new dependency, no network, no storage, no randomness change (seeded
playtests).

## 9. Non-functional
- Normal suite: the new tests add ≈ 11 s (18 × 300 hands at ≈ 0.6 s) plus < 1 s for AC#3.
- Slow group: ≈ 170 s for 18 × 5,000 hands (§3). Timeout 180 s per test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest -- --game sng --lineup mixed --seed 42 --hands 5000 --size 2` (then sizes 3..10 and `--game cash`)
- New tests: `tests/playtest/bluff-everywhere.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-04;
  `tests/ui/bluff-always-on.acceptance.test.tsx` → SPEC-03.
- Judge end-to-end: run `npm run playtest -- --game cash --lineup mixed --seed 42 --hands 5000 --size 8` and the
  `--game sng … --size 5` run, and check that the `Bluffs: TAG` line shows non-zero bluff counts. Open Settings in
  `npm run dev` and confirm there is no bluff option. Run the SPEC-06 slow command
  (`TLH_SLOW_TESTS=1 npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts`).

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-16.16/qa.md`.
