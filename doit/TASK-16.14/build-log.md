# Build log — TASK-16.14

## BUILD
- `calling-station.json`: three zero bluff rules (c-bet, semi-bluff, river-bluff) with the §5 justifications; no
  `bluffFactors`. Decision code untouched (A-1).
- `bluff-check.ts`: `semiBluffs` in `ForbiddenBluff`/`FORBIDDEN_LABEL` (`semi-bluffs`); `NO_BLUFFS` (Calling
  station). `cli.ts`: `judgeForbiddenBluffs(bluffs.tallies(), NO_BLUFFS)` after the Rock's forbidden lines in
  `extraOutside`; help clause ", and the Calling station never bluffs".
- Re-pins exactly as in §5, each commented `// TASK-16.14:`: semi-bluff AC#8, continuation-bet AC#8, river-bluff
  AC#6 (each "absent" check → `get(rule)?.probability` `toBe(0)`, one check for one check); unit `style.test.ts`
  (size 3); `cli.test.ts` help strings (2). No other locked test failed.
- New tests: `tests/bots/calling-station-bluff.acceptance.test.ts` (SPEC-01..03; 18 spots, seeds 0..19,
  LOWEST_SEED, 0xffffffff), `tests/playtest/calling-station-bluff-profile.acceptance.test.ts` (SPEC-04..06),
  unit SPEC-08 in `bluff-check.test.ts`. Docs paragraph in `docs/stats/style-stats.md`.
- Mutation check: removing the `NO_BLUFFS` judging line from `cli.ts` made SPEC-04 fail
  (`semi-bluffs: expected [] to deeply equal [ Array(1) ]`); restored.

### Commands (all run one at a time, foreground)
- `npx vitest run` on the 7 touched/new test files: 65 passed.
- `npm run lint`: clean. `npm run typecheck`: clean. `npm run format`: run.
- `npm test` (full, coverage): 567 files passed, 12 skipped; 2271 tests passed, 72 skipped; exit 0.
  (Afterwards the new bots test was compacted; re-run of the 3 new/changed test files: 16 passed.)
- `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles` (alone, 3:12): **exit 0**
  - `Bluffs: Calling station, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share 0.0%
    (0/6303), heads-up c-bet rate 6.2% (69/1114), …`
  - `Style: Calling station, 100000 hands, VPIP 59.7% (band 45.0-65.0%), PFR 7.1% (band 3.0-10.0%), aggression
    18.6% (band 10.0-25.0%)`
  - TAG 18.8 / 14.4 / 65.2, Maniac 55.6 / 53.0 / 77.7, Rock 8.4 / 7.0 / 50.7 — all in band
  - `Bluff audit: 36032 bluffs audited, 0 violations`; no `Outside band:` line; `Style check: passed`;
    `Invariant violations: 0`
- Not run here (Judge / opt-in): seeds 7 and 1234, `test:slow`, e2e (no decision/RNG change, A-1).

### Notes
- Scope: ≈ 560 changed lines vs budget 520 (warn band); the two new acceptance files are ≈ 490 lines vs the
  ≈ 360 estimate (copied view/mock helpers and the 18-spot table).
