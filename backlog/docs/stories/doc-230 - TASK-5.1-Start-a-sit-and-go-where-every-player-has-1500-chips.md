---
id: doc-230
title: 'TASK-5.1: Start a sit-and-go where every player has 1,500 chips'
type: other
created_date: '2026-11-30T02:18:00Z'
updated_date: '2026-11-30T02:18:00Z'
---
# TASK-5.1: Start a sit-and-go where every player has 1,500 chips

Status: Done · Completed: 2026-11-29 · Epic: TASK-5 · Milestone: not recorded in the artifacts · Requirements: REQ-008.1, REQ-008.2 (level 1 only), REQ-008.6 (record fields only) · Branch: doit/TASK-5.1

## What was asked
Starting a sit-and-go from Game Config seats every player at 1,500 chips with level-1 limits 20/40 and blinds 10/20. The start record says sit-and-go and has no stake or buy-in. The playtest (`--game sng`) is clean and reproducible. A hand and its views carry the game type and the level (AC#1 to AC#6). Spec: doit/TASK-5.1/spec.md.

Most of this already worked (TASK-2.4 and the existing `seatSession`). The story closed the gaps: one engine definition of the sit-and-go table, the game type and level carried through hand and view, and acceptance tests that pin the behaviour.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Public engine interface: `gameType` optional (default `'cash'`) and `level` (null in cash, required integer >= 1 in a sit-and-go) on `HandConfig`. Both always present on `HandState` and `PlayerView`. New errors `RangeError('Invalid game type')` / `('Invalid level')`. No persisted format change. Auto-accepted. | yes | See A-1 to A-3. | See A-1 to A-3. |
| Q-2 | Edit TASK-1.5's locked `tests/engine/player-view.acceptance.test.ts`: add the two keys and their cash values only. Auto-accepted. | yes | AC#6 forces it. | Make the fields optional (A-1 alternative). |
| A-1 | `HandState` and `PlayerView` always carry `gameType`/`level` (`'cash'`/`null` in cash). Needs the additive locked-test edit. | yes | Simpler for E07-S17 than optional fields. Views are never persisted, so no stored format changes. | Optional fields, only in a sit-and-go. |
| A-2 | `HandConfig.gameType` is optional and defaults to `'cash'`. `level` must be absent or null in cash, and is required in a sit-and-go. | yes | Existing callers stay unchanged. Requiring the level stops TASK-5.4 silently dealing level 1. | Required fields everywhere; level defaulting to 1. |
| A-3 | Errors `Invalid game type` and `Invalid level`, thrown after the existing `validate(snapshot)`. | yes | Matches the engine's error style. | Reuse `Invalid hand config`. |
| A-4 | The engine does not check that `stakes` match `sitAndGoStakes(level)`. The level is a label, and callers pass both. | yes | Keeps `createHand` free of schedule knowledge. | Derive stakes from the level. |
| A-5 | `sitAndGoStakes(level)` returns the last scheduled level's stakes for levels past the end. | yes | REQ-008.2 (limits stay at L10). TASK-5.4 only appends levels. | Throw past the end. |
| A-6 | AC#4/AC#5's literal 10,000-hand commands run in the opt-in slow group (`TLH_SLOW_TESTS=1`, `npm run test:slow`). Every push runs the same checks on 1,000 hands. The Judge ran the literal commands (SPEC-12). | yes | Standing slow-tests-opt-in rule. A 10,000-hand sng run takes about 13 s, and three are needed. | Run 10,000 hands on every push (about +40 s). |
| A-7 | "Starting player count" is `config.players`. "No stake or buy-in" means no `stake` key in `config`, no `buyIn` key in the record, and `rebuys: 0`. | yes | `sessionRecord` stores a clone of the config. No buy-in field exists. | A new `startingPlayers` field (a persisted-format change). |
| A-8 | The every-push "each starts fresh" check uses a heads-up run (`--size 2`, seed 42, 1,000 hands). | yes | There, sit-and-gos finish in the run (11 fresh starts). The 6-max seed-42 run never finishes its first sit-and-go in 10,000 hands. | Pick a 6-max seed that finishes (it would drift with bot tuning). |

## Clarifications and decisions
- Q-1 and Q-2 were auto-accepted under the autopilot rule (recommended options, including the locked-test edit). The text is in doit/TASK-5.1/qa.md. No question went to the user (`questions: 0`).
- The spec SC-1 scope concern (see Known limitations) was recorded and left out of scope.

## What was built
- `src/engine/sit-and-go.ts` (new): `SIT_AND_GO_STARTING_CHIPS` (1,500), a frozen one-level `SIT_AND_GO_LEVELS`, and `sitAndGoStakes(level)`. It rejects non-safe-integer and below-1 levels, and clamps past the end of the schedule.
- `src/engine/hand.ts`: `GameType`. Optional validated `HandConfig.gameType`/`level`. `HandState.gameType`/`level` are set on the dealt state and carry through the transitions.
- `src/engine/player-view.ts`: `PlayerView.gameType`/`level`, copied by name.
- `src/table/session.ts`: re-exports `GameType` and the starting chips. `SIT_AND_GO_LEVEL_1` is derived from the engine schedule (the name is kept because 8 test files import it). New `tableLevel(config)`. `dealHand` passes the game type and level.
- `src/playtest/runner.ts`: the duplicate `SNG_STAKES`/`SNG_STARTING_CHIPS` are removed. `GAMES.sng` reads the engine module and gains `gameType`/`level`. `playHand` and `replayHand` pass both.
- `package.json`: the new playtest acceptance file is added to `test:slow`.
- Tests: `tests/engine/sit-and-go.test.ts`, `tests/table/sit-and-go-start.acceptance.test.ts`, `tests/playtest/sit-and-go-playtest.acceptance.test.ts`, `e2e/sit-and-go-start.spec.ts`. Edited: `tests/playtest/runner.test.ts`, and the locked `tests/engine/player-view.acceptance.test.ts` (unlocked under TASK-1.5, additive only).
- No dependencies were added, and nothing under `src/advice`, `src/bots` or `tests/golden/*.json` was touched.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, AC#3 | Playwright `e2e/sit-and-go-start.spec.ts`: Start game opens a 6-player sit-and-go at 1,500 with blinds 10/20 | pass | Judge round 1 |
| SPEC-02 | AC#2 | Acceptance: every table size 2 to 10 starts every seat at 1,500 | pass | Judge round 1 |
| SPEC-03 | AC#3 | Acceptance: the start record holds sit-and-go, player count, no stake or buy-in | pass | Judge round 1 |
| SPEC-04, 05, 10 | AC#4, AC#5 | Playtest acceptance: 9,000 chips stay at the table with no violations, byte-identical reruns, and a fresh sit-and-go after a finish | pass | Judge round 1 |
| SPEC-06 to 09 | AC#6 | Acceptance and unit tests for the game type and level in hands, views, validation and the schedule | pass | Judge round 1 |
| SPEC-11, 13 | DoD | `npm run lint && npm run typecheck && npm test`, and `npx playwright test` | pass | Judge round 1 |
| SPEC-12 | AC#4, AC#5 | Golden tests, literal 10,000-hand sng playtest hashed twice, cash playtest, and slow acceptance | pass | Judge round 1 |
| SPEC-14, 15 | DoD | CI run on the branch and doc listed. The diff touches no advice, bots or golden data and adds no screen | pass | Judge round 1 |

- Judge: round 1 passed 15 of 15 SPEC items, with no blocking findings and no unproven AC or DoD item. All ACs and DoD items are checked.
- Gates: 4 runs. Build run 1 failed only because the machine was overloaded by the builder's concurrent Playwright run. Run 2 passed when rerun alone. Fix runs 3 and 4 passed.

## Review
One round (code and security). There were no blocking findings. Security reported nothing: no new I/O, storage format or randomness source, and the new view fields are public table facts.

### Non-blocking review notes (deliberately not fixed)
- NIT `src/table/session.ts:134`: `SIT_AND_GO_LEVEL_1` calls `sitAndGoStakes(1)` twice. It is the spec's literal form.
- NIT `tests/playtest/sit-and-go-playtest.acceptance.test.ts:186`: `toBe` on two numbers cannot prove they come from the same binding.
- J-1-01: `createHand` treats `gameType: null` as absent and deals a cash hand instead of throwing. The type forbids null, so it is unreachable.

## How to try it
- `npm test` and `npx playwright test e2e/sit-and-go-start.spec.ts`
- `npm run -s playtest -- --game sng --size 6 --hands 10000 --seed 42`
- `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/sit-and-go-playtest.acceptance.test.ts` (or `npm run test:slow`)

## Run metrics
Questions asked: 0 (2 auto-accepted) · assumptions logged: 8 (A-1 to A-8) · review rounds: 1 · judge rounds: 1 · gate runs: 4 (1 failure from machine load) · escalations: 0 · changed lines: 628 against a budget of 520 (a warning only, mostly tests), 12 or so files.

## Known limitations and follow-ups
- [trainer] Read the live level instead of the hardcoded `level: … ? 1 : null` in `src/stats/hand-record.ts:239` and `src/table/session-record.ts:158`. Suggested owner: TASK-5.4, as an added AC (for the orchestrator to add).
- SC-1, left as is: the playtest CLI prints `Largest pot: $1020` for a sit-and-go (`src/playtest/cli.ts:271`), and the invariant message uses `$` (`src/engine/invariants.ts:501`). This is a developer CLI, not the trainer UI, so it is not user-visible. TASK-5.3 owns chips-not-dollars in the UI.
- Out of scope by design: levels 2 to 10 and level advance (TASK-5.4, TASK-5.5), and empty seats, busts and finish position (TASK-5.2, TASK-5.7).

### Not tracked (below the value bar)
- J-1-01 (`gameType: null` treated as absent, unreachable by type).
- The two reviewer NITs above.
- SC-1 playtest CLI `$` output (developer tool).

## Lessons for the factory (proposals — not applied)
- The first gate failed from machine overload while the builder ran Playwright concurrently, and passed on a lone rerun. Proposal: tell builders not to run Playwright or the full suite in parallel with a gate run.
- Line budget overrun (628 against 520, mostly tests). Proposal: have the spec's budget count test lines separately.
