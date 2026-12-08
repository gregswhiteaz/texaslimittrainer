## BUILD (TASK-1.18)

- `ci.yml`: `Build` runs `npm run build:pages`; `Upload Pages artifact` (main push only, upload-pages-artifact v5.0.0 pinned) after `Build`; new `deploy` job exactly as spec §5 (deploy-pages v5.0.1 pinned). Prettier kept the `if:` on one line.
- `installHeadTags` adds the `rel="icon"` link (icon-192) second.
- New `tests/ci/pages-deploy.acceptance.test.ts` (5 tests, SPEC-01..04, 06): text parsing copied from ci-jobs test; the deploy `if:` is read from ci.yml, substituted and evaluated by a recursive-descent evaluator (no eval) over the 12-row truth table (rows 3-5 generated per core job, 25 cases); unknown contexts throw.
- Appended SPEC-05 e2e test to `e2e/pages-base.spec.ts`.
- Cross-story edits per spec §5 / Q-1 (additive only) in ci-jobs, workflow, branch-protection and install-plugin tests.
- README and docs/ui/install.md wording per Q-2.
- Commands: `npm run format`; `npm run lint` (pass); `npm run typecheck` (pass); `npm test` → 522 files passed / 12 skipped, 2052 tests passed / 69 skipped, coverage thresholds met; `npm run e2e` → 869 passed / 47 skipped; `npx playwright test e2e/pages-base.spec.ts` → 5 passed / 1 skipped (new test passes in chromium and webkit); Run command build:pages + icon grep → OK.
- Scope: 11 files incl. changes.md; ~440 changed lines (above the 340 budget, below the 2x fail line), mostly the 279-line acceptance test (evaluator + truth table) and prettier's README table re-pad.
