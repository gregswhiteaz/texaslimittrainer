---
id: doc-208
title: 'TASK-2.10: Pre-fill Game Config from my last session'
type: other
created_date: '2026-11-29T02:11:00Z'
updated_date: '2026-11-29T02:11:00Z'
---
# TASK-2.10: Pre-fill Game Config from my last session

Status: Done · Completed: 2026-11-28 · Epic: TASK-2 — Launch and set up a session · Milestone: m-2 · Requirements: REQ-012, REQ-005 · Branch: doit/TASK-2.10

## What was asked
Game Config should open pre-filled from the last game the user actually started: game type, table size, cash stake, line-up preset and every bot row's style. The record is saved on each Start game that opens a new Table, and not on Resume. A fresh install, or a store with no record, shows Cash game, 6 players, $4/$8, Mixed, Rapid. A stored stake that is not one of the six cash stakes falls back to $4/$8. Speed is not remembered (TASK-2.11 owns that). Spec: doit/TASK-2.10/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | AC#1's "seat 2 changed to Rock" means table seat 2 (at 9 players, user at seat 5, that is bot Fay, TAG under Tough). | yes | Seat 2 is a bot seat at 9 players. | Re-aim the test at another seat |
| A-2 | "Started" means a new Table actually opens: Start game with no paused session, Start game after a failed paused-session read, and End session and start. A cancelled or failed end-session prompt saves nothing. | yes | The task says "each Start game (not Resume)", and a cancelled prompt starts nothing. | Save on button press instead |
| A-3 | The record is validated on read. A bad stake falls back to $4/$8 and the rest is kept. Any other bad field (type, players, preset, styles length or style, non-object) makes the whole record unusable. Game Config then shows the first-use defaults and the problem is logged. | yes | Matches AC#6 and avoids a crash from a hand-edited store. | Keep partial records |
| A-4 | Bot styles are stored in Opponents-row order (clockwise from the user), not by seat number. | yes | Rows and names are defined by clockwise position, so it survives future random seating. | Use a seat to style map |
| A-5 | No schema-version field in the record yet. | yes | TASK-13.6 adds versions to all stores. | Add `version: 1` |
| A-6 | While the launch read is pending (a few ms), New game shows an empty busy `<main aria-busy>`. A failed read logs `Last configuration could not be read` and uses the defaults. | yes | `useState` initial values are read once on mount. | Mount with defaults and re-key |
| A-7 | A failed save logs `Last configuration could not be saved`. It does not block the Table, and the in-memory value is still updated. | yes | The record is a convenience (REQ-012 is Could). | Show an error |
| A-8 | A sit-and-go record has no stake. Game Config keeps its hidden cash stake at $4/$8. | yes | A sit-and-go session uses no cash stake. | Also store the hidden stake |

## Clarifications and decisions
- Q-1 (autopilot, auto-accepted as recommended): store one record in the existing `meta` store under key `'lastConfig'` as `{ gameType, players, stake?, preset, styles[] }`. This needs no DB version bump and does not break the locked store-name checks (D-1).
- Q-2 (autopilot, auto-accepted as recommended): unlock `e2e/players-choice.spec.ts` (owner TASK-2.2) and change line 152 only. After starting each size, the reopened Game Config now expects that size (`label`) instead of `'6 (6-max)'` (D-2).
- D-3: the pure logic lives in headless `src/table/last-config.ts`. `configPrefill(config, null)` returns exactly the old initial state, so existing renders are unchanged.
- D-4: `onStart` becomes `(config, preset)`. The preset is screen state and cannot be recovered from a session config whose `lineUp` is `Custom`.

## What was built
- Data flow: App reads the record once at launch into `lastConfig` state. Game Config gets it as the optional `last` prop and seeds its state once through `configPrefill`. When a Table opens, `startTable(config, preset)` builds the record with `lastConfigOf`, updates state and writes it without blocking. Resume and Cancel write nothing.
- Files:
  - `src/table/last-config.ts` (new): `LastConfig`, `lastConfigOf`, `parseLastConfig`, `configPrefill`, reader/writer interfaces. `parseLastConfig` checks every `styles` index, including sparse holes.
  - `src/storage/hand-store.ts`: `readLastConfig()` and `writeLastConfig()` on the `meta` store, with strict durability. `AppStore` gains the interfaces.
  - `src/ui/config/GameConfigScreen.tsx`: `last` prop and `onStart(config, preset)`.
  - `src/ui/App.tsx`: launch read, busy placeholder, `startTable` on all three new-Table paths.
  - `docs/storage/last-config.md` (new) and `docs/storage/persistent-storage.md`.
  - Tests: `tests/table/last-config.test.ts`, `tests/storage/last-config-store.test.ts`, `tests/ui/game-config-prefill.acceptance.test.tsx`, `e2e/last-config.spec.ts`. The Q-2 amendment is in `e2e/players-choice.spec.ts`.
- Config: no new configuration and no new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 to SPEC-14 | AC#1-6, DoD#1-12 | Vitest unit, store and render tests plus Playwright acceptance (Chromium and WebKit) | PASS (14 of 14 items, 0 item failures) | judge/verdict-1.json |

- `npm test`: 1604 passed, 0 failed, with coverage thresholds held. `npm run e2e`: 431 passed, 19 skipped, 0 failed in Chromium and WebKit. Lint and typecheck were clean.
- Judge round 1: PASS. The end-to-end check against the preview build showed the defaults on first open, the 9-player Tough/Fay Rock restore, Cancel and reload keeping the saved values, and the sit-and-go case. The integrity check found nothing, and the only locked-test change was the approved Q-2 line.
- Gates: 5 runs. Run 3 FAILED only because two Vitest processes ran at once and shared the coverage directory. Run 4 passed after a rerun, and run 5 passed again after the final fixes.

## Review
- Round 1 security MAJOR `sparse-styles-bypass-validation`: `Array.every` skips holes, so a sparse `styles` array passed validation. Fixed in 802df0fe by validating `Array.from(styles)`, with a new unit case. Round 2 security found nothing.
- No blocking code findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR `indirect-default-stake-lookup` (`src/table/last-config.ts:100`): the $4/$8 fallback runs a second `CASH_STAKES` search with a cast. It is correct but hard to read. A module-level `DEFAULT_STAKE` would be clearer.
- MINOR `third-game-types-copy` (`src/table/last-config.ts:49`): `GAME_TYPES` now exists in three places (`last-config.ts`, `GameConfigScreen.tsx`, `hand-record.ts`). One export from `session.ts` would remove the duplication.
- NIT `unpolled-first-lastconfig-read` (`e2e/last-config.spec.ts:190`): the first `storedLast` read does not poll, although the save is fire-and-forget. It could flake on a slow runner. Later checks already use `expect.poll`.

## How to try it
- `npm test` and `npm run e2e` (the spec is `e2e/last-config.spec.ts`).
- By hand: `npm run build && npm run preview`. Start a 9-player $10/$20 Tough game, go Home, then open New game. The values are restored, and they survive a reload.

## Run metrics
Questions: 2 (both auto-accepted) · assumptions logged: 8 · review rounds: 2 · judge rounds: 1 · gate runs: 5 (1 spurious fail) · escalations: 0 · changed lines: 1077 (35 files including doit artifacts).

## Known limitations and follow-ups
- Speed pre-fill and a Realistic option are out of scope (TASK-2.11). Reset all data is TASK-12.4 and schema versions are TASK-13.6.
- Follow-ups that clear the value bar: none.
- Not tracked (below the value bar):
  - [trainer] Hoist a `DEFAULT_STAKE` constant in `last-config.ts`. It is readability only.
  - [trainer] Export one `GAME_TYPES` from `session.ts` and use it in the three places. It is duplication only.
  - [trainer] Poll the first `storedLast` read in `e2e/last-config.spec.ts:190`. It has not failed in any run.
  - [infra] Gate run 3 failed because of two concurrent Vitest coverage runs. It was a one-off from the orchestration and passed on rerun.

## Lessons for the factory (proposals — not applied)
- Gate run 3 failed on the shared Vitest coverage directory because two runs overlapped. Run gates serially, or give each run its own `--coverage.reportsDirectory`.
- The spec's §5 and SPEC-07 disagreed about the stake object identity (`DEFAULT_SESSION_CONFIG.stake` against a `CASH_STAKES` member). The builder settled it. Spec review should check identity wording against the code.
