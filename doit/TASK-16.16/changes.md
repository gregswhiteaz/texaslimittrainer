# Changes — TASK-16.16

- `tests/playtest/bluff-everywhere.acceptance.test.ts` — new acceptance test (SPEC-01, SPEC-02, SPEC-04): `main` in-process with `--game cash|sng --lineup mixed --seed 42 --hands HANDS --size 2..10` (HANDS = 5,000 under `TLH_SLOW_TESTS=1`, else 300); each run exits 0, plays HANDS hands, has 0 invariant violations and ≥ 1 bot bluff summed over its `Bluffs:` lines; plus the test:slow listing check.
- `tests/ui/bluff-always-on.acceptance.test.tsx` — new acceptance test (SPEC-03): no `/bluff/i` settings key (defaults or parsed), no `/bluff/i` text on the Settings screen, and the relative-import closure of `src/bots/bluff.ts`, `tag.ts`, `decide.ts` reaches no settings, storage or UI file.
- `package.json` — appended `tests/playtest/bluff-everywhere.acceptance.test.ts` to the `test:slow` file list (SPEC-04).
- `doit/TASK-16.16/changes.md` — this file.
- `doit/TASK-16.16/build-log.md` — build log, bluff counts and timings.

No new dependencies. No `src/` change.
