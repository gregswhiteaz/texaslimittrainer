# TASK-1.18 changes

- `.github/workflows/ci.yml` — `checks` builds `npm run build:pages` and, on a push to `main` only, uploads `dist` with `actions/upload-pages-artifact` (pinned v5.0.0); new `deploy` job (`Deploy to GitHub Pages`) that needs every other job, runs only on a green main push, has only `pages: write` + `id-token: write`, the `github-pages` environment, a non-cancelling `pages` concurrency group and one `actions/deploy-pages` step (pinned v5.0.1).
- `tools/pwa/install-plugin.ts` — `installHeadTags(base)` adds `<link rel="icon" type="image/png" sizes="192x192" href="<base>icons/icon-192.png">` (second tag).
- `tests/ci/pages-deploy.acceptance.test.ts` — new acceptance test: SPEC-01 (deploy `if:` evaluated over the truth table, no eval), SPEC-02, SPEC-03, SPEC-04, SPEC-06.
- `e2e/pages-base.spec.ts` — appended SPEC-05 test (tab icon under `/texaslimittrainer/`, chromium + webkit). No existing line changed.
- `tests/ci/ci-jobs.acceptance.test.ts` — cross-story edit (D-4/Q-1): `Upload Pages artifact` step, `deploy` job, `deploy` needs, `build:pages`, two new actions, 7 + 2 + 1 timeouts; checkout/setup-node assertions kept for every job but `deploy`.
- `tests/ci/workflow.test.ts` — cross-story edit (D-4/Q-1): `deploy` job with no npm commands, `build:pages`, upload and deploy `if:` lines, 7 × 30 timeouts.
- `tests/ci/branch-protection.acceptance.test.ts` — cross-story edit (D-4/Q-1): `deploy` job id; `deploy` excluded from contexts (ten contexts unchanged).
- `tests/pwa/install-plugin.test.ts` — cross-story edit (D-4/Q-1): icon href added second in both `hrefs(...)` lists.
- `README.md` — published URL in "Install as an app"; CI intro sentence, `checks` row and new `Deploy to GitHub Pages` row; branch-protection note that deploy is not a required check.
- `docs/ui/install.md` — published URL in the intro, "Four tags" with `<link rel="icon">`, icon head link in the Pages section, Deployment paragraph.

No new dependencies.
