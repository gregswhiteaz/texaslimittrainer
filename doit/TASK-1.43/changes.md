# TASK-1.43 changes

- `.github/dependabot.yml` — modified: one TASK-1.43 removal-condition comment line directly above each semver-major `ignore` item (`@types/node`, `typescript`) (SPEC-01).
- `tests/ci/dependabot.acceptance.test.ts` — modified (unlocked under TASK-1.24 and TASK-1.36, strengthen only): added module-level `NPM_TAIL` constant and an exact-tail `toBe` assertion in the third `it`; updated the `@types/node` ignore fragment to include the new comment line. All existing assertions kept (SPEC-01, SPEC-02).

No new dependencies.
