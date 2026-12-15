# Build log — TASK-16.16 (BUILD)

## What was done
- Added `tests/playtest/bluff-everywhere.acceptance.test.ts` (SPEC-01, SPEC-02, SPEC-04): 9 sizes × cash/sng through `main` in-process with the AC's flags, `--hands 300` normally, 5,000 under `TLH_SLOW_TESTS=1`; plus the test:slow listing check (19 tests).
- Added `tests/ui/bluff-always-on.acceptance.test.tsx` (SPEC-03). Import closure of `src/bots/bluff.ts`, `tag.ts`, `decide.ts`: 32 files (21 `.ts` + 11 JSON data files), all under `src/advice/`, `src/bots/`, `src/engine/`.
- Appended the bluff-everywhere file to `package.json` `test:slow`.
- No `src/` change (`git diff --quiet 8e3efdd3 -- src/ && echo unchanged` → unchanged). No locked test touched.

## Five-thousand-hand bluff counts (seed 42, `--lineup mixed --hands 5000`, CLI; TAG line c-bet / semi / river bluffs)
Every run exited 0 and printed `Hands played: 5000` and `Invariant violations: 0`. Other styles' `Bluffs:` lines read 0/0/0.

| Size | cash (c/s/r) | cash s | sng (c/s/r) | sng s |
|---|---|---|---|---|
| 2 | 498 / 181 / 137 | 9 | 497 / 198 / 137 | 9 |
| 3 | 162 / 81 / 113 | 9 | 202 / 82 / 111 | 9 |
| 4 | 88 / 66 / 49 | 10 | 110 / 71 / 47 | 9 |
| 5 | 78 / 61 / 42 | 9 | 78 / 52 / 42 | 7 |
| 6 | 144 / 81 / 66 | 10 | 113 / 57 / 55 | 8 |
| 7 | 105 / 59 / 47 | 15 | 137 / 58 / 57 | 11 |
| 8 | 55 / 27 / 23 | 13 | 72 / 48 / 38 | 10 |
| 9 | 46 / 28 / 18 | 13 | 67 / 43 / 38 | 8 |
| 10 | 65 / 39 / 36 | 14 | 109 / 66 / 33 | 9 |

These are identical to the spec-time measurement (§3).

## Commands and results (all run one at a time)
- `npm run format` → clean. `npm run lint` → exit 0. `npm run typecheck` → exit 0.
- `npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts` → 19 passed, 15.7 s on its own.
- `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts` → 19 passed, 254.8 s (summed test time 396.7 s across workers; slowest single 5,000-hand run 36.5 s, within the 180 s timeout).
- `npm test` → exit 0; 556 files passed / 12 skipped; 2217 tests passed / 69 skipped; 209.7 s wall. Under coverage and parallel load the 18 new 300-hand runs took 3.2–7.6 s each (≈ 78 s summed test time across workers); AC#3 took 11 ms.
- `npm run e2e` → exit 0; 904 passed, 48 skipped (3.4 min).
- `TLH_SLOW_TESTS=1 npm run test:slow` → 152 passed, 1 failed (34 files, 1,113 s). The only failure is the expected `tests/playtest/check-styles-three-seats.acceptance.test.ts` (TASK-16.7), not edited. bluff-everywhere passed 19/19 within it.
