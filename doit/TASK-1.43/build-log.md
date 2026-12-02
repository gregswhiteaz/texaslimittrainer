# TASK-1.43 build log

## BUILD (2026-12-02)
- AC#2 re-check before editing: `npm view typescript-eslint peerDependencies` -> typescript `>=4.8.4 <6.1.0` (latest 8.74.0, no v9 dist-tag); `npm view typescript dist-tags` -> latest `7.0.2`; `.nvmrc` 22.18.0; engines `>=22.18.0`. Condition NOT met -> both ignores kept, no blocked.json.
- `.github/dependabot.yml`: added the two SPEC-01 comment lines directly above each ignore item.
- `tests/ci/dependabot.acceptance.test.ts`: added the `NPM_TAIL` constant (`[...].join('\n') + '\n'`), updated the `@types/node` ignore fragment to include the comment line, and appended the exact-tail assertion. All existing assertions kept; `expect(` count +1.
- Deviation from the spec's literal line: `entries[1]?.slice(entries[1].indexOf('    groups:\n'))`. The spec's `entries[1].slice(...)` fails `tsc` (TS2532 under noUncheckedIndexedAccess). If `entries[1]` is missing, the result is `undefined`, so `toBe` still fails. The check is not weakened.
- Mutation check 1: temp edit `typescript-eslint` -> `typescript-eslinT` in exclude-patterns -> 1 failed / 2 passed (caught first by an existing fragment `toContain`). File restored.
- Mutation check 2 (only the `toBe` covers this line): temp edit `TypeScript 7` -> `TypeScript 8` in the typescript comment -> 1 failed / 2 passed, AssertionError at `dependabot.acceptance.test.ts:76` (`toBe`, Object.is equality). File restored from backup; re-run -> 3 passed.
- `npx vitest run tests/ci/dependabot.acceptance.test.ts` -> 3 passed.
- `npm test` (before the `?.` fix) -> 520 files passed / 12 skipped; 2045 tests passed / 69 skipped. The gate-1 test failure was a coverage-dir lock clash with that concurrent run, not a test failure.
- `npm run typecheck` -> clean (after the `?.` fix). `npm run lint` -> pass (eslint + prettier, includes the yml). `npm run format` -> no changes.
- `npm test` (final, after the `?.` fix) -> exit 0; 520 files passed / 12 skipped; 2045 tests passed / 69 skipped. The gate-2 test failure was again a coverage-dir lock clash with this still-running run. No vitest process is left running.
