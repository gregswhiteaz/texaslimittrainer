# Spec: TASK-1.18 — Deploy the app to GitHub Pages from main when all checks pass

Status: READY (approved 2026-12-08)
Task: TASK-1.18 · Parent/epic: TASK-1 · Requirements: REQ-064 (REQ-064.3) · Dream: limit-holdem-trainer

## 1. Summary
decision-12 (which supersedes decision-10) publishes the trainer at https://gregswhiteaz.github.io/texaslimittrainer/.
TASK-13.18 made the build work under that base (`npm run build:pages`). This task adds the deploy to
`.github/workflows/ci.yml`. On a push to `main`, the `checks` job builds the Pages build and uploads `dist/` as
the Pages artifact. A new `deploy` job publishes it with `actions/deploy-pages`, but only after every check job
in the run has succeeded. Pull requests, other branches and the daily schedule never deploy.

The task also closes three TASK-13.18 follow-ups. `index.html` gets a tab icon under the base path, so nothing
is requested from the site root. README and `docs/ui/install.md` give the published URL. The no-trailing-slash URL
is checked on the live site.

## 2. Scope
- In scope:
  - `.github/workflows/ci.yml`:
    - In the `checks` job, the `Build` step runs `npm run build:pages` instead of `npm run build`.
    - A new `Upload Pages artifact` step goes straight after `Build`. It runs only on a push to `main` and uses
      `actions/upload-pages-artifact` with `path: dist`.
    - A new `deploy` job (name `Deploy to GitHub Pages`) has `needs:` on every other job and a
      main-push-and-all-green `if:`. It sets the Pages permissions, the `github-pages` environment and a `pages`
      concurrency group. Its one step is `actions/deploy-pages`.
  - `tools/pwa/install-plugin.ts`: `installHeadTags(base)` adds `<link rel="icon" type="image/png"
    sizes="192x192" href="<base>icons/icon-192.png">`.
  - New acceptance test `tests/ci/pages-deploy.acceptance.test.ts`. It covers the workflow structure, an
    evaluation of the `deploy` job's `if:` over a scenario table, and the docs wording.
  - One appended test in `e2e/pages-base.spec.ts` for the tab icon under the base. No existing assertion changes.
  - Cross-story edits to the earlier tests that pin the old workflow or head shape (D-4, Q-1):
    `tests/ci/ci-jobs.acceptance.test.ts`, `tests/ci/workflow.test.ts`,
    `tests/ci/branch-protection.acceptance.test.ts` and `tests/pwa/install-plugin.test.ts`.
  - `README.md` ("Install as an app" and the "Continuous integration" jobs table and intro) and
    `docs/ui/install.md` (intro, "What the build adds" tag count, "GitHub Pages build" section): add the published
    URL and the deploy description (wording per Q-2).
- Not doing:
  - Any repository or Pages settings change. Pages `build_type` is already `workflow`, and the `github-pages`
    environment already allows only `main`. No `gh api` writes.
  - `actions/configure-pages` (A-2). No Jekyll, no `.nojekyll`, no custom domain, no `404.html`.
  - A new workflow file, a `workflow_run` or `workflow_dispatch` trigger, or any branch or path filter on `on:`.
  - Changing the workflow-level `concurrency` (A-4), the e2e, coverage, sweeps, changes or tooling jobs, or
    `tools/ci/*`.
  - A custom deploy or check script. Stock actions only.
  - A live-site test in any test suite. The live checks are the post-merge commands in SPEC-07, SPEC-08 and SPEC-09.
  - Changing `index.html` itself, `vite.config.ts`, the CSP, the service worker or the precache list. The
    icon is already precached.
  - Writing the decision-12 body (see Scope concerns).
  - New npm dependencies.
- Scope budget: files=10, lines=340   (ci.yml ~+25/−1, pages-deploy.acceptance.test.ts ~170, ci-jobs.acceptance.test.ts ~±25, workflow.test.ts ~±15, branch-protection.acceptance.test.ts ~±4, install-plugin.ts ~+6, install-plugin.test.ts ~±6, pages-base.spec.ts ~+30, README.md ~±20, docs/ui/install.md ~±15)

### Scope concerns (not solved by this task)
- The decision-12 body is still empty, because the decision CLI only takes a title (doc-285 follow-up). Writing
  it needs a backlog decision edit, which is outside a code story. The orchestrator can do it at finalisation, or
  it can become a small task.
- The workflow-level `concurrency` (`ci.yml:12-14`, `cancel-in-progress: true`) cancels a running main CI,
  including an in-flight deploy, when a newer push to main arrives. The newer run then deploys if it is green. If
  the newer run fails, the site stays on the last deployed green build, not on the cancelled one (A-4).

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The `checks` job builds with `npm run build:pages` and uploads that `dist/` as the Pages artifact. The `deploy` job only deploys it, with no checkout, install or rebuild (D-1). | yes | Cheapest: no second `npm ci` + build (~60–90 s per main push saved). The bytes that passed lint, typecheck and build are the bytes deployed. The default root build is still built on every push by the e2e web servers (`playwright.config.ts:29-38`). | `deploy` runs checkout, setup-node, `npm ci` and `build:pages` itself, leaving `checks` unchanged. |
| A-2 | No `actions/configure-pages` step. | yes | Pages is already set up with source "GitHub Actions" (task brief). The base path is fixed by `build:pages`, and there is no static-site generator to configure. `deploy-pages` fails with a clear error if Pages is off. | Add `actions/configure-pages` before the deploy step. |
| A-3 | The tab icon is the existing `icons/icon-192.png` (`tools/pwa/app-icons.ts:22`), linked as `type="image/png" sizes="192x192"`. It is added for every base, so the local build at `/` also stops asking for `/favicon.ico`. | yes | It is the TLH logo icon already generated and precached, so there is no new image (`tests/pwa/install-build.acceptance.test.ts` allows exactly 5 images). One code path for both bases. | A dedicated 32 px or 48 px favicon (a new generated image), or an icon only for the Pages base. |
| A-4 | The workflow-level `cancel-in-progress: true` stays. The `deploy` job adds only its own `concurrency: { group: pages, cancel-in-progress: false }`. | yes | Changing CI-wide cancellation is outside this story. A cancelled older deploy is replaced by the newer run's deploy. | `cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}` at workflow level. |
| A-5 | The `Upload Pages artifact` step goes right after `Build` and before `Playtest`, not at the end of `checks`. | yes | It keeps `Playtest` as the last step, which `tests/ci/workflow.test.ts:81-83` pins. If `Playtest` fails, the job fails, `deploy` is skipped and the unused artifact expires after 1 day. | Upload after `Playtest` and edit that assertion. |
| A-6 | The docs-wording check lives in `tests/ci/pages-deploy.acceptance.test.ts` (tooling group). It runs when README or `.github/` changes and on the daily schedule, not on every push. | yes | One new test file. `README.md` is already a tooling path (`tools/ci/tooling-changed.js:28-41`). A wording drift in `docs/ui/install.md` alone is caught within a day. | A separate `tests/pwa/pages-docs.acceptance.test.ts` in the sweeps group. |
| A-7 | `deploy` keeps the standard `timeout-minutes: 30` that every CI job has. | yes | `tests/ci/ci-jobs.acceptance.test.ts:255-272` requires 30 for every job. A deploy takes well under a minute. | A lower limit, with an exception in that test. |

## 3. Current system
- CI is one workflow, `.github/workflows/ci.yml`. It triggers on `push`, `pull_request` and a daily `schedule`
  (`ci.yml:3-7`). The default token is `permissions: contents: read` (`ci.yml:9-10`). The workflow-level
  concurrency is `ci-<event>-<ref>` with cancel-in-progress (`ci.yml:12-14`). The jobs are `e2e` (matrix,
  2 browsers × 2 shards), `checks` (`ci.yml:89-115`: audits, lint, typecheck, `npm run build` at
  `ci.yml:112-113`, the 10,000-hand playtest), `coverage`, `sweeps` (3 shards), `changes` and `tooling`
  (`needs: changes`, runs only on tooling changes). The four check jobs have `if: github.event_name !=
  'schedule'`. Every job has `runs-on: ubuntu-24.04` and `timeout-minutes: 30`.
- Action pinning convention: `uses: owner/repo@<40-hex sha> # vX.Y.Z`. This is enforced by
  `tests/ci/workflow.test.ts` ("pins every action to a full commit SHA") and `tests/ci/ci-jobs.acceptance.test.ts:180-200`,
  which also pins the exact set of actions used in ci.yml. Dependabot updates all `github-actions` weekly in one
  group (`.github/dependabot.yml:3-11`), so new actions are covered automatically. Current releases (looked up
  with `gh api`):
  - `actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5.0.0`, inputs `path`, `name`
    (default `github-pages`) and `retention-days` (default 1).
  - `actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1`, which needs only `pages: write` +
    `id-token: write` (its README, "Usage" §2) and outputs `page_url`.
- Tests that pin the workflow text, all read ci.yml as text without a YAML parser:
  - `tests/ci/workflow.test.ts` (TASK-1.7 and later): the job list and `npm` commands per job (`:49-78`), the
    full list of `if:` lines (`:95-110`), and the job timeouts `[30×6]` (`:128`, `:218-220`).
  - `tests/ci/ci-jobs.acceptance.test.ts` (TASK-1.50, TASK-1.53): the `EXPECTED` jobs and steps (`:55-115`).
    Each job must start with checkout + setup-node and has no `needs` except `tooling` (`:134-139`). It also pins
    the checks run list (`:150-160`), the action set (`:184-191`) and the total job timeouts `6 + 2 + 1` (`:267`).
  - `tests/ci/branch-protection.acceptance.test.ts`: the job ids (`:16-23`), and the README protection
    `contexts` = every job name except `changes` (`:24-41`).
  - These tests run in the tooling group (`npm run test:tooling`), which CI runs only when a tooling path
    changes (`.github/`, `tests/ci/`, `README.md`, `index.html`, …, `tools/ci/tooling-changed.js:15-41`) and on
    the daily schedule.
- Pages base: `package.json` `"build:pages": "vite build --base /texaslimittrainer/"` writes `dist/`. The
  install plugin reads Vite's resolved base (`tools/pwa/install-plugin.ts:52-56`) and injects
  `installHeadTags(base)` (`:33-43`: manifest link, apple-touch-icon link, theme-color meta) at the end of
  `<head>`. `index.html` has no `<link rel="icon">` (`index.html:1-12`), so browsers request `/favicon.ico` at the
  site root (doc-285 caveat).
- `ICONS` (`tools/pwa/app-icons.ts:21-26`) are `icons/icon-192.png`, `icons/icon-512.png`,
  `icons/icon-maskable-512.png` and `icons/apple-touch-icon-180.png`. All are generated at build and precached.
- Head-tag tests: `tests/pwa/install-plugin.test.ts:52-58,87-90` (unit, TASK-13.18) assert the exact `hrefs()` of
  the link tags. `tests/pwa/install-build.acceptance.test.ts:17-21,101-113` asserts that the three existing tags
  appear once. It does not assert the full set, so an added tag passes. `e2e/install.spec.ts` reads only the
  manifest and apple links.
- `e2e/pages-base.spec.ts` (TASK-13.18) serves the Pages build on `http://localhost:4177/texaslimittrainer/`
  (`playwright.config.ts:49-55`) with `serviceWorkers: 'allow'`. It records every request and asserts each is
  under the base (`:97-104`).
- Docs: `README.md:52` says "It is not published anywhere." and `docs/ui/install.md:3-5` says "The app is not
  published". `docs/ui/install.md:49-61` has the "GitHub Pages build" section. `docs/ui/install.md:17-18` says
  "Three tags at the end of `<head>`". The README jobs table is at `README.md:68-77`, and the branch-protection
  section at `README.md:228-257` lists ten contexts.
- Commands: `npm test` (all Vitest with coverage), `npm run test:tooling`, `npm run e2e`, `npm run lint`
  (sync-copies + eslint + `prettier --check .`, so YAML and Markdown are formatted by prettier), `npm run typecheck`.
- Existing code to reuse:
  - `tests/ci/ci-jobs.acceptance.test.ts:21-49` `jobsOf` / `headerValue` / `runOf` → copy the same text-parsing
    approach in the new test. Copy, don't import: test files don't export helpers, and the locked file must not be
    restructured.
  - `tests/support/sandbox.ts` `REPO_ROOT` → file paths.
  - `installHeadTags` in `tools/pwa/install-plugin.ts` → the only place the icon link is added.
  - `e2e/pages-base.spec.ts` constants `ORIGIN`, `BASE`, `test.use(...)` → the appended tab-icon test.
  - Stock actions `actions/upload-pages-artifact` and `actions/deploy-pages` → the whole deploy, no scripts.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Reuse `checks`' build: the `Build` step becomes `npm run build:pages`, and `Upload Pages artifact` (main push only) uploads `dist`. `deploy` has a single `deploy-pages` step. | (b) A self-contained `deploy` job that runs checkout, setup-node, `npm ci`, `build:pages` and upload. | Cheaper: a few seconds of upload on main pushes only, against ~60–90 s for (b). It deploys exactly the bytes checked in that job. PR and branch CI time is unchanged in both (A-1). | no | n/a |
| D-2 | `deploy` has `needs: [e2e, checks, coverage, sweeps, changes, tooling]` (every other job) and `if: github.event_name == 'push' && github.ref == 'refs/heads/main' && !cancelled() && needs.e2e.result == 'success' && needs.checks.result == 'success' && needs.coverage.result == 'success' && needs.sweeps.result == 'success' && needs.changes.result == 'success' && (needs.tooling.result == 'success' \|\| needs.tooling.result == 'skipped')` on one line. | `needs` without an `if:` status function: a skipped `tooling` (the usual case) would then skip the deploy. `needs: [checks]` only: e2e, unit or sweep failures would still deploy. `!contains(needs.*.result, 'failure')`: less explicit, and lets a skipped core job through. | `!cancelled()` stops the default `success()` from skipping `deploy` when `tooling` is legitimately skipped. Each core job must be `success`. `tooling` may be `skipped` only when `changes` succeeded and said so. A matrix job's `needs.<id>.result` is `success` only when every leg succeeds. | yes (deploy gate) | n/a (states AC#1–#3 directly) |
| D-3 | `deploy` job: `name: Deploy to GitHub Pages`, `runs-on: ubuntu-24.04`, `timeout-minutes: 30`, `permissions: { pages: write, id-token: write }`, `environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }`, `concurrency: { group: pages, cancel-in-progress: false }`, one step `Deploy to GitHub Pages` (`id: deployment`, `uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1`). | Workflow-wide `pages`/`id-token` permissions. `cancel-in-progress: true` for pages. | Least privilege: only the deploy job gets write and OIDC, and the job-level block replaces `contents: read` because it checks nothing out. The environment's branch policy (main only) is a second, server-side guard for AC#3. Pages recommends not cancelling a running deployment. | no | n/a |
| D-4 | Cross-story edits to earlier tests that pin the old workflow or head shape. Each edit is additive or extends a pinned list. No assertion is weakened (§5 "Cross-story test edits"). | Put the deploy in a separate workflow (`workflow_run`), which can't use `needs:` and would rebuild. Skip the favicon in the default build (still needs the unit-test edit). | AC#1–#3 need a new job in ci.yml, and those files pin the exact job list. Precedent: TASK-1.50 D-6 and TASK-1.53 D-5. | yes | user (Q-1, auto-accepted 2026-12-08) |
| D-5 | Docs wording for the published URL (README "Install as an app", `docs/ui/install.md` intro and a "Deployment" paragraph). | Keep "not published". | AC#5. The text is user-visible. | yes | user (Q-2, auto-accepted 2026-12-08) |

## 5. Design

### Files to create / modify
- `.github/workflows/ci.yml` — `checks` builds `build:pages` and uploads the Pages artifact on a main push. New `deploy` job.
- `tools/pwa/install-plugin.ts` — `installHeadTags` adds the `rel="icon"` link.
- `tests/ci/pages-deploy.acceptance.test.ts` — new acceptance test (SPEC-01..04, SPEC-06).
- `e2e/pages-base.spec.ts` — one appended test (SPEC-05).
- `tests/ci/ci-jobs.acceptance.test.ts` — cross-story edit (D-4).
- `tests/ci/workflow.test.ts` — cross-story edit (D-4).
- `tests/ci/branch-protection.acceptance.test.ts` — cross-story edit (D-4).
- `tests/pwa/install-plugin.test.ts` — cross-story edit (D-4).
- `README.md` — published URL, deploy row and sentence in the CI section.
- `docs/ui/install.md` — published URL, four head tags, deployment paragraph.

### Components, interfaces and data
- `ci.yml` `checks` job steps, in order: `Check out`, `Set up Node from .nvmrc`, `Install dependencies`,
  `Audit shipped dependencies`, `Audit all dependencies`, `Lint`, `Typecheck`, `Build`
  (`run: npm run build:pages`), `Upload Pages artifact`, `Playtest`. The new step's body is exactly:
  ```yaml
      - name: Upload Pages artifact
        if: github.event_name == 'push' && github.ref == 'refs/heads/main'
        uses: actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5.0.0
        with:
          path: dist
  ```
  The job's `name:` stays `Lint, typecheck, build and playtest`, so the branch-protection context is unchanged.
- `ci.yml` `deploy` job, appended after `tooling`:
  ```yaml
    deploy:
      name: Deploy to GitHub Pages
      needs: [e2e, checks, coverage, sweeps, changes, tooling]
      if: github.event_name == 'push' && github.ref == 'refs/heads/main' && !cancelled() && needs.e2e.result == 'success' && needs.checks.result == 'success' && needs.coverage.result == 'success' && needs.sweeps.result == 'success' && needs.changes.result == 'success' && (needs.tooling.result == 'success' || needs.tooling.result == 'skipped')
      runs-on: ubuntu-24.04
      timeout-minutes: 30
      permissions:
        pages: write
        id-token: write
      environment:
        name: github-pages
        url: ${{ steps.deployment.outputs.page_url }}
      concurrency:
        group: pages
        cancel-in-progress: false
      steps:
        - name: Deploy to GitHub Pages
          id: deployment
          uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
  ```
  If prettier reflows the `if:` line, the builder keeps prettier's output. The new test reads the expression
  whether it is on one line or folded (`>-`).
- `installHeadTags(base = '/')` returns, in order: the manifest link, then
  `{ tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '192x192', href: `${base}icons/icon-192.png` },
  injectTo: 'head' }`, then the apple-touch-icon link and the theme-color meta. The built `index.html` then
  contains `<link rel="icon" type="image/png" sizes="192x192" href="/texaslimittrainer/icons/icon-192.png">`
  (Pages) or `… href="/icons/icon-192.png">` (default).

### Rules and algorithms
- Deploy gate truth table. `deploy` runs only in row 1 or 2. `needs.e2e`, `checks`, `coverage`, `sweeps` and
  `changes` together are "core".

  | # | event | ref | cancelled() | core results | tooling | deploy? |
  |---|---|---|---|---|---|---|
  | 1 | push | refs/heads/main | false | all success | success | yes |
  | 2 | push | refs/heads/main | false | all success | skipped | yes |
  | 3 | push | refs/heads/main | false | one of them failure (each in turn) | success | no |
  | 4 | push | refs/heads/main | false | one of them cancelled (each in turn) | success | no |
  | 5 | push | refs/heads/main | false | one of them skipped (each in turn) | success | no |
  | 6 | push | refs/heads/main | false | all success | failure / cancelled | no |
  | 7 | push | refs/heads/main | true | all success | success | no |
  | 8 | pull_request | refs/pull/7/merge | false | all success | success | no |
  | 9 | push | refs/heads/doit/TASK-1.18 | false | all success | success | no |
  | 10 | schedule | refs/heads/main | false | all skipped | success | no |
  | 11 | push | refs/tags/v1.0.0 | false | all success | skipped | no |
  | 12 | pull_request | refs/heads/main | false | all success | success | no |
- Evaluating the `if:` in the test. The test does not restate the expression. It reads the deploy job's `if:`
  text from ci.yml, then:
  - substitutes `github.event_name`, `github.ref` and each `needs.<id>.result` with single-quoted values, and
    `cancelled()` with `true`/`false`;
  - asserts that the result contains only quoted strings, `true`, `false`, `==`, `!=`, `&&`, `||`, `!`, `(`, `)`
    and whitespace (it throws otherwise, e.g. on an unknown context);
  - evaluates it with a small recursive-descent evaluator in the test, with GitHub's operator precedence:
    `!` > `==`/`!=` > `&&` > `||`, and parentheses.

  The test must not use `eval` or `new Function`. Unknown identifiers fail the test, which forces `needs` and
  the `if:` to stay in sync.

### Docs wording (approved by Q-2)
- README `## Install as an app` opening line: "TLH Trainer is published at
  https://gregswhiteaz.github.io/texaslimittrainer/: open it in Chrome or Safari and install it the same way as
  below. It also installs from the production build served on your Mac:". The local steps stay.
- `docs/ui/install.md` intro: "The app is published at https://gregswhiteaz.github.io/texaslimittrainer/ (the
  `npm run build:pages` build, deployed by CI from `main`). It also installs from the production build served
  locally by `vite preview` at http://localhost:4180 (base path `/`)."
- `docs/ui/install.md` "GitHub Pages build" section gains a "Deployment" paragraph: "Every push to `main` whose
  checks all pass is deployed by the `Deploy to GitHub Pages` job in `.github/workflows/ci.yml`; pull requests,
  other branches and the daily schedule never deploy. `https://gregswhiteaz.github.io/texaslimittrainer` (no
  slash) redirects to the app." "Three tags" becomes "Four tags" and lists `<link rel="icon">`.
- README CI jobs table gains a row `Deploy to GitHub Pages`: "only on a push to `main`, after every other job
  passes: publishes the `checks` job's `npm run build:pages` output with `actions/deploy-pages`; skipped
  otherwise". The `checks` row says "build (`npm run build:pages`; on `main` it also uploads `dist/` as the Pages
  artifact)". The branch-protection paragraph notes that `Deploy to GitHub Pages` is not a required check (the
  ten contexts are unchanged).

### Error handling and configuration
- If any job in `needs` fails, is cancelled, or (for core jobs) is skipped, `deploy` shows as skipped. No
  deployment is created, and the run's conclusion is the failing job's.
- If `deploy-pages` fails (Pages off, environment policy rejects the ref), the `deploy` job fails, so the run on
  main is red. The action's error message names the cause. No retry wrapper.
- The `github-pages` environment's branch policy rejects any non-main ref server-side, even if the `if:` were
  wrong.
- Artifact: name `github-pages` (default), retention 1 day (default). It is uploaded only on a main push.

### Cross-story test edits (D-4, approved by Q-1)
Each edit only adds the new job or step, or changes `npm run build` to `npm run build:pages` in the `checks` job.
Unlocks per owner task (reason "TASK-1.18 Q-1"; the orchestrator records each unlock and notes it on the owner
task):
- TASK-1.7 (later extended by TASK-1.50/1.53): `tests/ci/workflow.test.ts`.
- TASK-1.50 (extended by TASK-1.53): `tests/ci/ci-jobs.acceptance.test.ts`.
- TASK-1.24 (extended by TASK-1.50/1.53): `tests/ci/branch-protection.acceptance.test.ts`.
- TASK-13.18: `tests/pwa/install-plugin.test.ts` (unit) and `e2e/pages-base.spec.ts` (append-only).
- `tests/ci/ci-jobs.acceptance.test.ts`:
  - `EXPECTED.checks.steps` gains `'Upload Pages artifact'` after `'Build'`.
  - `EXPECTED.deploy = { name: 'Deploy to GitHub Pages', steps: ['Deploy to GitHub Pages'] }`.
  - The per-job loop keeps the checkout and setup-node assertions for every job except `deploy`. It asserts
    `needs` is `'changes'` for `tooling`, `'[e2e, checks, coverage, sweeps, changes, tooling]'` for `deploy`,
    and undefined otherwise.
  - `runs.get('checks')` becomes `[…, 'npm run typecheck', 'npm run build:pages', undefined, 'npm run playtest -- --hands 10000 --seed 42']`.
  - The action set gains `'actions/deploy-pages'` and `'actions/upload-pages-artifact'`.
  - Total timeouts become `7 + 2 + 1`.
  - The schedule test's loop over `['e2e', 'checks', 'coverage', 'sweeps']` is unchanged. `deploy` gets its own
    `if:` assertion in the new test.
- `tests/ci/workflow.test.ts`:
  - The job keys gain `'deploy'`, with `deploy: []` commands. The `checks` commands use `'npm run build:pages'`.
  - The `if:` list gains, in file order, the upload step's condition after the `checks` job condition, and the
    deploy condition last.
  - The two timeout assertions become 7 × 30.
  - All other assertions are unchanged. In particular, "never ignores a failing check" still forbids
    `continue-on-error`, `|| true` and `set +e`. The deploy `if:` contains `||` only inside the expression,
    never `|| true`.
- `tests/ci/branch-protection.acceptance.test.ts`:
  - The job id list gains `'  deploy:'`.
  - The `contexts` filter also excludes `deploy`, because it is skipped on every PR and is not a merge gate.
    The expected ten contexts are unchanged, and README keeps "all ten".
- `tests/pwa/install-plugin.test.ts`: the expected `hrefs(...)` lists gain the icon href in second position:
  `'/texaslimittrainer/icons/icon-192.png'` and `'/icons/icon-192.png'`.
- `e2e/pages-base.spec.ts`: one new `test(...)` appended at the end of the file. No existing line changes except
  imports, if one is needed.

## 6. Behaviour specification

### SPEC-01: Only a green push to main deploys
- Verifies: AC#1, AC#2, AC#3, DoD#1
- Behaviour: Given the `deploy` job's `needs` and `if:` as written in `.github/workflows/ci.yml`, When its `if:`
  is evaluated for every row of the §5 truth table, Then it is true for rows 1 and 2 and false for rows 3–12.
  Rows 3–5 are generated for each id in `needs` other than `tooling` (5 ids × 3 results), so every
  core job's failure, cancellation or skip blocks the deploy. In addition:
  - `needs` equals the list of every other job id in ci.yml, in file order: `[e2e, checks, coverage, sweeps,
    changes, tooling]`. A future job not added to `needs` fails this.
  - `deploy` is the last job.
  - `on:` still has no `branches`/`paths` filters and no `workflow_dispatch` or `workflow_run`.
- Verification: acceptance `tests/ci/pages-deploy.acceptance.test.ts::deploys to GitHub Pages only from a push to main after every check job succeeds`

### SPEC-02: The checks job builds the Pages build and uploads it only on a push to main
- Verifies: AC#1, AC#3, AC#6
- Behaviour: Given ci.yml, When the `checks` job is read, Then:
  - its `Build` step runs exactly `npm run build:pages`;
  - the next step is `Upload Pages artifact`, with body exactly
    `if: github.event_name == 'push' && github.ref == 'refs/heads/main'`,
    `uses: actions/upload-pages-artifact@<40-hex> # vX.Y.Z`, `with:` / `path: dist`;
  - the `Lint`, `Typecheck` and `Playtest` steps are still in `checks`, and `Playtest` is last;
  - no other job in ci.yml uses `upload-pages-artifact` or `deploy-pages`.

  Because the artifact root is `dist/` with `index.html` at its top, GitHub Pages serves `/texaslimittrainer/`
  from it and redirects `/texaslimittrainer` to it (pre-merge proxy for AC#6).
- Verification: acceptance `tests/ci/pages-deploy.acceptance.test.ts::the checks job builds the Pages build and uploads dist as the Pages artifact only on a push to main`

### SPEC-03: The deploy job has only the Pages permissions, the protected environment and a pages concurrency group
- Verifies: AC#1, AC#3
- Behaviour: Given ci.yml, When the `deploy` job header and steps are read, Then:
  - `name` is `Deploy to GitHub Pages`, `runs-on` is `ubuntu-24.04` and `timeout-minutes` is `30`;
  - its `permissions:` block is exactly `pages: write` and `id-token: write` (no other keys);
  - the workflow-level `permissions:` is still exactly `contents: read`, and no other job has a `permissions:` block;
  - `environment:` has `name: github-pages` and `url: ${{ steps.deployment.outputs.page_url }}`;
  - `concurrency:` has `group: pages` and `cancel-in-progress: false`;
  - it has exactly one step, `Deploy to GitHub Pages`, with `id: deployment` and
    `uses: actions/deploy-pages@<40-hex> # vX.Y.Z`, and no `with:` and no `run:`.
- Verification: acceptance `tests/ci/pages-deploy.acceptance.test.ts::the deploy job has only the Pages permissions, the github-pages environment and a non-cancelling pages concurrency group`

### SPEC-04: The Pages build's index.html links the tab icon under the base
- Verifies: AC#4, DoD#8
- Behaviour: Given `installHeadTags('/texaslimittrainer/')` and `installHeadTags()`, When they are called,
  Then each contains exactly one `rel: 'icon'` link:
  - attrs `{ rel: 'icon', type: 'image/png', sizes: '192x192', href: '/texaslimittrainer/icons/icon-192.png' }`,
    and `href: '/icons/icon-192.png'` for the default;
  - the href's file is an `ICONS` entry (`icons/icon-192.png`, size 192);
  - every link href starts with the base.

  The updated unit lists in `tests/pwa/install-plugin.test.ts` assert the same hrefs in order: manifest, icon,
  apple-touch-icon.
- Verification: acceptance `tests/ci/pages-deploy.acceptance.test.ts::the Pages head links the TLH Trainer tab icon under the base path`

### SPEC-05: In the browser the Pages build declares and loads its tab icon under /texaslimittrainer/
- Verifies: AC#4, DoD#1, DoD#7, DoD#8
- Behaviour: Given the Pages build served at `http://localhost:4177/texaslimittrainer/` (port 4177 server), When
  a page opens `/texaslimittrainer/` and the Home heading `TLH Trainer` is visible, Then:
  - `head link[rel="icon"]` has count 1, `href` `/texaslimittrainer/icons/icon-192.png`, `type` `image/png` and
    `sizes` `192x192`;
  - the icon decodes with `naturalWidth` × `naturalHeight` = 192 × 192;
  - `fetch` of the href returns 200 with `content-type` starting `image/png`;
  - no `head link[rel~="icon"]` and no `head link[rel="shortcut icon"]` has an href outside
    `/texaslimittrainer/`;
  - every request the context records (`context.on('request')`) is under `http://localhost:4177/texaslimittrainer/`.

  This runs in chromium and webkit.
- Verification: acceptance `e2e/pages-base.spec.ts::the GitHub Pages build links its TLH Trainer tab icon under /texaslimittrainer/`

### SPEC-06: README and the install guide give the published URL
- Verifies: AC#5
- Behaviour: Given `README.md` and `docs/ui/install.md`, When they are read, Then:
  - both contain `https://gregswhiteaz.github.io/texaslimittrainer/`;
  - neither matches `/not published/i`;
  - the README `## Install as an app` section contains the URL;
  - the README `## Continuous integration` section names `Deploy to GitHub Pages` and says it runs only on a
    push to `main` after every check passes (contains `main`);
  - `docs/ui/install.md` says `Four tags` (not `Three tags`) and names `rel="icon"`.

  Wording per §5 "Docs wording" (Q-2).
- Verification: acceptance `tests/ci/pages-deploy.acceptance.test.ts::README and the install guide give the published URL`

### SPEC-07: The merged main build is live on GitHub Pages (proven post-merge on the live site)
- Verifies: AC#1
- Behaviour: Given the task branch merged to main as commit `$SHA`, and main's CI run for `$SHA` finished with
  conclusion `success`, When the live site is checked, Then:
  - that run's `Deploy to GitHub Pages` job has conclusion `success`;
  - the latest `github-pages` deployment has `sha == $SHA` and its latest status is `success`;
  - `https://gregswhiteaz.github.io/texaslimittrainer/` returns 200, and its HTML has
    `<title>TLH Trainer</title>` and a script under `/texaslimittrainer/assets/`;
  - `https://gregswhiteaz.github.io/texaslimittrainer/manifest.webmanifest` has
    `scope == "/texaslimittrainer/"`.

  Pre-merge proxies are SPEC-01, SPEC-02 and SPEC-03, plus the local build command in §10.
- Verification: command `SHA=$(git rev-parse origin/main); RUN=$(gh run list --workflow CI --branch main --commit "$SHA" --event push --limit 1 --json databaseId,conclusion --jq '.[0] | select(.conclusion=="success") | .databaseId'); test -n "$RUN" && test "$(gh run view "$RUN" --json jobs --jq '.jobs[] | select(.name=="Deploy to GitHub Pages") | .conclusion')" = success && DEP=$(gh api 'repos/gregswhiteaz/texaslimittrainer/deployments?environment=github-pages&per_page=1' --jq '.[0]') && test "$(echo "$DEP" | jq -r .sha)" = "$SHA" && test "$(gh api "$(echo "$DEP" | jq -r .statuses_url)" --jq '.[0].state')" = success && curl -sf https://gregswhiteaz.github.io/texaslimittrainer/ | grep -q '<title>TLH Trainer</title>' && curl -sf https://gregswhiteaz.github.io/texaslimittrainer/ | grep -q 'src="/texaslimittrainer/assets/' && curl -sf https://gregswhiteaz.github.io/texaslimittrainer/manifest.webmanifest | jq -e '.scope == "/texaslimittrainer/"'` (post-merge, run by the orchestrator; allow up to 10 min after the run for CDN propagation)

### SPEC-08: The live site has its tab icon under the base and no root favicon link (proven post-merge on the live site)
- Verifies: AC#4
- Behaviour: Given the deployed site, When `https://gregswhiteaz.github.io/texaslimittrainer/` is fetched,
  Then:
  - its HTML contains exactly one `rel="icon"` link, equal to
    `<link rel="icon" type="image/png" sizes="192x192" href="/texaslimittrainer/icons/icon-192.png">`;
  - no `href="/favicon` appears;
  - `https://gregswhiteaz.github.io/texaslimittrainer/icons/icon-192.png` returns 200 with `content-type:
    image/png`, and its PNG IHDR width and height are 192.

  Manual: in desktop Chrome with DevTools → Network (Disable cache, "All" filter), loading the URL shows the TLH
  logo in the tab and no request to `https://gregswhiteaz.github.io/favicon.ico`. Playwright and CDP page logs
  don't see the browser's own favicon fetch, which is why this part is manual.

  Pre-merge proxies are SPEC-04 and SPEC-05.
- Verification: command `H=$(curl -sf https://gregswhiteaz.github.io/texaslimittrainer/) && test "$(echo "$H" | grep -o '<link rel="icon"[^>]*>')" = '<link rel="icon" type="image/png" sizes="192x192" href="/texaslimittrainer/icons/icon-192.png">' && ! echo "$H" | grep -q 'href="/favicon' && curl -sfI https://gregswhiteaz.github.io/texaslimittrainer/icons/icon-192.png | grep -qi '^content-type: image/png' && test "$(curl -sf https://gregswhiteaz.github.io/texaslimittrainer/icons/icon-192.png | od -An -tu1 -j16 -N8 | tr -s ' ' | sed 's/^ //')" = '0 0 0 192 0 0 0 192'` (post-merge), plus the manual Chrome DevTools check above

### SPEC-09: The URL without a trailing slash reaches the app (proven post-merge on the live site)
- Verifies: AC#6
- Behaviour: Given the deployed site, When `https://gregswhiteaz.github.io/texaslimittrainer` (no slash) is
  requested, Then:
  - the response is a 301 redirect whose `Location` is `https://gregswhiteaz.github.io/texaslimittrainer/`
    (GitHub Pages directory redirect);
  - following it ends at 200 with `<title>TLH Trainer</title>`;
  - in a browser, the address bar ends at `/texaslimittrainer/` and the Home heading `TLH Trainer` shows.

  The pre-merge proxy is SPEC-02 (the artifact root is `dist/`, with `index.html` at its top) and the local check
  `test -f dist/index.html` in §10.
- Verification: command `test "$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' https://gregswhiteaz.github.io/texaslimittrainer)" = '301 https://gregswhiteaz.github.io/texaslimittrainer/' && curl -sfL https://gregswhiteaz.github.io/texaslimittrainer | grep -q '<title>TLH Trainer</title>'` (post-merge)

### SPEC-10: Existing suites, coverage, golden spots and boundaries stay green
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5
- Behaviour: Given the change, When the full local suite runs, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0 with zero errors;
  - that run includes the golden-spot suite (`tests/golden/`) at 100%, the coverage thresholds (≥ 90% headless
    folders, ≥ 70% overall) and the import-boundary tests;
  - the cross-story-edited tests pass;
  - `npm run e2e` passes, including `e2e/install.spec.ts` and the existing `e2e/pages-base.spec.ts` tests,
    with the new icon link.

  No engine, bots, advice or stats file changes, so DoD#5 holds trivially and stays tested.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-11: Not-applicable DoD items are untouched
- Verifies: DoD#6, DoD#7, DoD#9, DoD#12
- Behaviour: Given the diff against `main`, When the changed paths are listed, Then none is under `src/engine/`,
  `src/bots/`, `src/advice/`, `src/stats/` or `src/ui/`, and none is a strategy-content file. Why each item does
  not apply:
  - DoD#6: no engine, bots or advice change. The 10,000-hand playtest still runs in `checks` on every push.
  - DoD#7: no screen added or changed. The only DOM change is a `<head>` link, which SPEC-05 checks in chromium
    and webkit. axe has nothing new to scan.
  - DoD#9: no strategy content.
  - DoD#12: no screen or dialog. The icon is already in the precache list
    (`tests/pwa/install-build.acceptance.test.ts`, "the manifest and icons are precached").
- Verification: command `! git diff --name-only main...HEAD | grep -E '^src/(engine|bots|advice|stats|ui)/|^src/advice/content|\.golden\.'`

### SPEC-12: CI is green on the story branch
- Verifies: DoD#10
- Behaviour: Given the task branch is pushed, When its CI run for the head commit finishes, Then its conclusion
  is `success`:
  - the tooling tests ran, because `.github/` and `tests/ci/` changed;
  - `Deploy to GitHub Pages` shows as skipped (not a main push);
  - `Upload Pages artifact` is skipped.
- Verification: command `RUN=$(gh run list --workflow CI --branch doit/TASK-1.18 --commit "$(git rev-parse HEAD)" --event push --limit 1 --json databaseId,conclusion --jq '.[0]'); test "$(echo "$RUN" | jq -r .conclusion)" = success && test "$(gh run view "$(echo "$RUN" | jq -r .databaseId)" --json jobs --jq '.jobs[] | select(.name=="Deploy to GitHub Pages") | .conclusion')" = skipped`

### SPEC-13: Story documentation is published
- Verifies: DoD#11
- Behaviour: Given the build is done, When the story doc is written (`doit/TASK-1.18/story-doc.md`) and
  published with the backlog CLI, Then `backlog doc list --plain` lists a doc titled with `TASK-1.18`. The doc
  states the live URL, that the deploy job runs only on a green main push, and the live check results of
  SPEC-07, SPEC-08 and SPEC-09.
- Verification: manual `backlog doc list --plain | grep -c 'TASK-1.18'` ≥ 1 (orchestrator finalisation step)

## 7. Edge cases
- One check job fails on main: SPEC-01 rows 3 and 6. `deploy` is skipped and the site keeps the last green build.
- A check job is cancelled (newer push, timeout, or a user cancel): rows 4 and 7. No deploy.
- `tooling` skipped (no tooling change on that push), the normal case on main: row 2 deploys. Row 3 with
  `changes` failing (`tooling` then skipped) does not.
- Schedule run on main: row 10. The core jobs are skipped by their own `if:`, and the event is not `push`.
- PR from a branch named `main` in a fork: row 12 (event is `pull_request`). The environment policy rejects it as
  well.
- Tag push: row 11.
- Two quick pushes to main: the workflow-level concurrency cancels the older run (A-4), and the `pages` group
  queues deploys without cancelling a running one. The newest green run deploys last.
- A new CI job added later and not in `needs`: SPEC-01's "needs equals every other job" assertion fails in the
  tooling tests.
- Artifact contains hidden files or symlinks: `vite build` output has neither. `upload-pages-artifact` excludes
  dotfiles and dereferences links by default. N/A.
- Re-running failed jobs on a main run: the re-run `checks` uploads the artifact again in the new attempt, and
  `deploy` then runs normally. This is standard GitHub behaviour and is not tested.
- `deploy-pages` failure (Pages disabled, API outage): the deploy job fails and main shows red. It can be re-run
  from the Actions UI. Not tested (it can't be reproduced pre-merge).
- Favicon in `npm run dev`: the install plugin is build-only (`apply: 'build'`), so dev still requests
  `/favicon.ico`. This is unchanged and dev-only. N/A.

## 8. Security considerations
- Token scope: the workflow default stays `contents: read`. Only `deploy` gets `pages: write` and `id-token: write`
  (SPEC-03). It runs no repository code (no checkout, no `run:`), so untrusted code never holds the Pages or
  OIDC token.
- Fork PRs and other branches: `deploy` never runs on `pull_request` or a non-main ref (SPEC-01). Second,
  server-side guard for AC#3: the `github-pages` environment's deployment branch policy allows only `main`
  (verified by the orchestrator via `gh api`: `custom_branch_policies: true`, one policy named `main`), so even a
  wrong `if:` could not deploy from another ref. This task changes no settings.
- Supply chain: the two new actions are first-party `actions/*`, pinned to full commit SHAs with version
  comments (SPEC-02, SPEC-03, `ci-jobs` pin test) and updated by Dependabot. No new npm dependencies.
- Injection: no `${{ }}` expression is interpolated into a `run:` script. The only expressions are in `if:`,
  `environment.url` and a step output.
- What gets published: only `dist/` from `build:pages` (the app's own files). No secrets exist in the build.
  The site is public by design (decision-12), and all user data stays in the browser (IndexedDB).
- The service-worker scope on the shared `gregswhiteaz.github.io` origin is limited to `/texaslimittrainer/`
  (TASK-13.18). No randomness, no logging changes.

## 9. Non-functional
- CI time on PRs and branches is unchanged: `Upload Pages artifact` and `deploy` are skipped. No step is added to
  the critical path, and `build:pages` costs the same as `build`.
- CI time on main: `Upload Pages artifact` adds about 3–5 s to `checks` (off the critical path, since e2e is
  longer). `deploy` runs after the slowest job and takes about 20–40 s (deploy-pages polling). No rebuild (D-1).
- E2E: one added test per browser, with a target under 5 s each. No new web server and no slow-group entry.
- Live check: deployment visible within 10 min of the green run (SPEC-07).

## 10. Test plan
- Test command: `npm test && npm run e2e`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build:pages && test -f dist/index.html && grep -q '<link rel="icon" type="image/png" sizes="192x192" href="/texaslimittrainer/icons/icon-192.png">' dist/index.html && npm run preview -- --base /texaslimittrainer/ --port 4178`, then open http://localhost:4178/texaslimittrainer/ (the tab shows the TLH logo). After merge: the live checks in SPEC-07, SPEC-08 and SPEC-09.
- New tests (path → SPEC ids):
  - `tests/ci/pages-deploy.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-06 (acceptance,
    locked after the first green build; runs in `npm run test:tooling` and `npm test`).
  - `e2e/pages-base.spec.ts::the GitHub Pages build links its TLH Trainer tab icon under /texaslimittrainer/` →
    SPEC-05 (acceptance, chromium + webkit).
  - Cross-story edits: `tests/ci/ci-jobs.acceptance.test.ts`, `tests/ci/workflow.test.ts`,
    `tests/ci/branch-protection.acceptance.test.ts` and `tests/pwa/install-plugin.test.ts` → SPEC-10.
- End-to-end scenario for the Judge:
  1. `npm run test:tooling` and `npx playwright test e2e/pages-base.spec.ts` pass.
  2. Run the Run command and confirm the tab icon in Chrome and Safari.
  3. Read the `deploy` job in ci.yml against the §5 truth table.
  4. On the pushed branch, confirm SPEC-12: the deploy job is skipped and the run is green.
  5. Post-merge, the orchestrator runs SPEC-07, SPEC-08 and SPEC-09 on the live URL.

## 11. Open questions
None. Q-1 and Q-2 were answered (auto-accepted, recommended options); see `doit/TASK-1.18/qa.md`, D-4 and D-5.

## 12. Clarifications log
See `doit/TASK-1.18/qa.md`.
