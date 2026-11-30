# TASK-6.14 build log

## BUILD
- Captured the 10,000-hand mixed playtest (`npm run -s playtest -- --hands 10000 --seed 42 --lineup mixed`) before any change (src identical to main): `Invariant violations: 0`, sha1 2451ef8f…
- `src/bots/style.ts`: deep freeze in `parseStyle` (objects/arrays frozen; Map/Set mutators shadowed by non-enumerable throwing own properties, then frozen). Doc line on `BotStyleData`.
- Added `tests/bots/fixed-styles.acceptance.test.ts` (SPEC-01/02/03) and `tests/bots/style-frozen.test.ts` (SPEC-04/05); appended the acceptance file to `test:slow`.
- `npx vitest run` on the two new files: 5 passed. `TLH_SLOW_TESTS=1 npx vitest run tests/bots/fixed-styles.acceptance.test.ts`: 3 passed, logged `AC#2 long run: 5000 hands` (~11 s).
- Existing locked tests touching parseStyle / test:slow (`tests/bots/style.test.ts`, `tests/playtest/tag-strength.acceptance.test.ts`, the `toEqual(<STYLE>)` acceptance tests): pass unedited.
- `npm run format`, `npm run lint`: 0 errors. `npm run typecheck`: exit 0.
- `npm test`: exit 0, 428 files passed / 11 skipped; 1775 tests passed / 66 skipped; coverage all files 90.52% statements, 90.86% lines.
- 10,000-hand playtest after the change: byte-identical to the baseline (`cmp` clean), `Invariant violations: 0`.
