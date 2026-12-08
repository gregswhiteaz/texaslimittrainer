---
id: doc-286
title: 'TASK-1.18: Deploy the app to GitHub Pages from main when all checks pass'
type: other
created_date: '2026-12-08T18:59:00Z'
updated_date: '2026-12-08T18:59:00Z'
---
# TASK-1.18: Deploy the app to GitHub Pages from main when all checks pass

Status: Done after merge (live checks pending) · Completed: 2026-12-08 · Epic: TASK-1 · Milestone: m-2 · Requirements: REQ-064 (REQ-064.3) · Branch: doit/TASK-1.18

## What was asked
decision-12 (supersedes decision-10) publishes the trainer at https://gregswhiteaz.github.io/texaslimittrainer/. TASK-13.18 made `npm run build:pages` produce a build for that base. This story adds the deploy.
- AC#1: a green push to main deploys to GitHub Pages.
- AC#2: a push to main with any failing check does not deploy.
- AC#3: other branches and pull requests do not deploy.
- AC#4: the tab shows the TLH icon and nothing is requested from the site root (`/favicon.ico`).
- AC#5: README and `docs/ui/install.md` give the published URL.
- AC#6: the URL without a trailing slash reaches the app.

Spec: doit/TASK-1.18/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `checks` builds with `build:pages` and uploads that `dist/`; `deploy` only deploys it (no checkout, install or rebuild) | yes | Saves a second `npm ci` + build (~60-90 s per main push); the deployed bytes are the checked bytes | `deploy` job does its own checkout, install and `build:pages` |
| A-2 | No `actions/configure-pages` step | yes | Pages is already set to "GitHub Actions"; base path is fixed by `build:pages` | Add the step before deploy |
| A-3 | Tab icon is the existing `icons/icon-192.png`, linked `type="image/png" sizes="192x192"`, for every base (the local `/` build too) | yes | No new image; one code path | Dedicated favicon image, or Pages-only icon |
| A-4 | Workflow-level `cancel-in-progress: true` stays; `deploy` adds its own `pages` group with `cancel-in-progress: false` | yes | CI-wide cancellation is out of scope | Make workflow-level cancel depend on `github.ref` |
| A-5 | `Upload Pages artifact` goes right after `Build`, before `Playtest` | yes | Keeps `Playtest` as the last step, which `workflow.test.ts` pins | Upload after Playtest and edit that assertion |
| A-6 | Docs-wording check lives in the tooling-group test `pages-deploy.acceptance.test.ts` | yes | One new test file; runs when README or `.github/` change, and daily | Separate test in the sweeps group |
| A-7 | `deploy` keeps `timeout-minutes: 30` | yes | `ci-jobs.acceptance.test.ts` requires 30 on every job | Lower limit plus an exception in that test |

## Clarifications and decisions
Both questions were auto-accepted in autopilot at the recommended option.
- Q-1: edit earlier stories' locked tests (ci-jobs, workflow, branch-protection, install-plugin). Accepted. Each was unlocked under its owning task (TASK-1.7, 1.50, 1.24, 13.18) with reason "TASK-1.18 Q-1". Edits are additive or extend a pinned list.
- Q-2: published-URL wording in README and install.md. Accepted as written in spec §11.
- D-1: reuse `checks`' build and artifact. D-2: `deploy` needs every other job and gates on one `if:` line. A skipped `tooling` counts as OK. D-3: deploy job has only `pages: write` and `id-token: write`, the `github-pages` environment and a `pages` concurrency group. D-4 and D-5 are the Q-1 and Q-2 decisions above.
- Spec Detective: the orchestrator verified through `gh api` that Pages `build_type` is `workflow` and the `github-pages` environment allows only `main`. This is a second guard for AC#3.

## What was built
- `.github/workflows/ci.yml`:
  - `checks` now runs `npm run build:pages`.
  - New `Upload Pages artifact` step (`actions/upload-pages-artifact` v5.0.0, `path: dist`) runs on a push to main only.
  - New `deploy` job "Deploy to GitHub Pages". It needs e2e, checks, coverage, sweeps, changes and tooling.
  - The `if:` is: push to `refs/heads/main`, `!cancelled()`, every core job `success`, tooling `success` or `skipped`.
  - It has one step, `actions/deploy-pages` v5.0.1. Both actions are pinned by SHA.
- `tools/pwa/install-plugin.ts`: `installHeadTags(base)` adds `<link rel="icon" type="image/png" sizes="192x192" href="<base>icons/icon-192.png">` as the second tag.
- `tests/ci/pages-deploy.acceptance.test.ts` (new, 5 tests):
  - It reads the deploy `if:` from ci.yml and evaluates it with a small recursive-descent evaluator (no `eval`) over a 12-row truth table (25 cases).
  - It also checks the checks-job steps, the deploy-job permissions, environment and concurrency, the built `index.html` icon tag, and the docs wording.
- `e2e/pages-base.spec.ts`: one appended test (tab icon under the base, chromium and webkit). No existing line changed.
- Cross-story test edits: `tests/ci/ci-jobs.acceptance.test.ts`, `tests/ci/workflow.test.ts`, `tests/ci/branch-protection.acceptance.test.ts`, `tests/pwa/install-plugin.test.ts`.
- `README.md` and `docs/ui/install.md`: published URL, CI intro, `checks` row and a new Deploy row, a note that deploy is not a required status check, "Four tags", and a Deployment paragraph.
- No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#2, AC#3 (and the gate for AC#1) | Acceptance test evaluates the deploy `if:` over the truth table | PASS | Judge: 25 cases. An independent 73,728-case YAML-parsed evaluation agrees. 10 workflow mutations are all caught. |
| SPEC-02 | AC#1, AC#3 | Acceptance test on the checks job steps | PASS | Build command and upload `if:` mutations are caught |
| SPEC-03 | AC#1, AC#3 | Acceptance test on deploy permissions, environment, concurrency | PASS | Extra-permission and cancel mutations are caught |
| SPEC-04 | AC#4 | Built `index.html` has the icon under the base (acceptance and unit tests) | PASS | Fails if the href is off the base |
| SPEC-05 | AC#4 | Playwright, chromium and webkit | PASS | One icon link, 200 image/png at 192x192, every request under the base |
| SPEC-06 | AC#5 | Acceptance test on docs wording | PASS | Mutations are caught |
| SPEC-07 | AC#1 | Live check after merge | PENDING | Judge verified the pre-merge proxies only |
| SPEC-08 | AC#4 | Live check after merge, plus manual Chrome DevTools check | PENDING | Pre-merge proxies pass |
| SPEC-09 | AC#6 | Live check after merge | PENDING | Local `vite preview` answers 404 for the no-slash URL, so the redirect cannot be proven locally |
| SPEC-10 | DoD | lint, typecheck, `npm test` (522 files, 2052 tests, 69 skipped, coverage thresholds met), `npm run e2e` (869 passed, 47 skipped) | PASS | Judge re-ran them |
| SPEC-11 | DoD | No engine, bots, advice, stats or ui source touched | PASS | `git diff` grep |
| SPEC-12 | DoD#10 | Branch CI run 48131455118 | PASS | Green. `Deploy to GitHub Pages` skipped and `Upload Pages artifact` skipped on a non-main push. `Tooling tests` ran. |
| SPEC-13 | DoD#11 | This document | Done at finalisation | |

- Acceptance state: ACs #2, #3 and #5 and DoD 1-10 and 12 are ticked. ACs #1, #4 and #6 are proven only after the merge to main, by SPEC-07, SPEC-08 and SPEC-09.
- Gate runs: 4 (build plus three fix runs), all PASS. Scope warnings: 444 changed lines against a 340 budget (fail line 680). Files: 10 of 10.
- Judge round 1: PASS. One LOW finding (J-1-01): SPEC-07/08/09/13 are deferred to the live checks. There were no send-backs.

## Live verification (pending)
These run after the merge to main. The orchestrator appends the results to the task notes. Any failure reopens the task.
- [ ] SPEC-07: the main CI run for the merge SHA succeeded and its `Deploy to GitHub Pages` job succeeded. The latest `github-pages` deployment has that SHA and status `success`. The site returns 200 with `<title>TLH Trainer</title>`. The manifest scope is `/texaslimittrainer/`.
- [ ] SPEC-08: the live HTML has exactly one `rel="icon"` link, `/texaslimittrainer/icons/icon-192.png`, and no `href="/favicon`. The icon returns 200 `image/png` at 192x192.
- [ ] SPEC-08 manual: in desktop Chrome DevTools, Network, Disable cache. The TLH logo shows in the tab and there is no request to `https://gregswhiteaz.github.io/favicon.ico`. This cannot be automated, because Playwright and CDP do not see the browser's own favicon fetch.
- [ ] SPEC-09: the no-slash URL returns a 301 to `.../texaslimittrainer/`. Following it ends at 200 with the app title.

## Review
No blocking findings. Code review round 1: two MINOR, and every rubric line passed. Security review round 1: one NIT, and no reachable vulnerabilities. Fork and Dependabot PR runs cannot reach `deploy`, permissions are least-privilege, the actions are SHA-pinned, and the artifact is built without secrets.

### Non-blocking review notes
- MINOR, `tests/ci/pages-deploy.acceptance.test.ts:65`: the hand-written tokenizer and evaluator is heavy (it is most of the file). It is kept, because it is the only test of the `if:` semantics.
- MINOR, `README.md:68`: prettier re-padded the whole CI jobs table, so the diff is noisy. Formatter side effect.
- NIT, `ci.yml:216`: the deploy job lists only `pages` and `id-token`, so `contents` is none. This is fine for `deploy-pages`. No change.
- The code reviewer did not write its review file. The orchestrator wrote `reviews/round-1/code.json` from the reviewer's report.

## How to try it
- Local check of the Pages build:
  `npm run build:pages && npm run preview -- --base /texaslimittrainer/ --port 4178`, then open http://localhost:4178/texaslimittrainer/.
- Tests: `npx vitest run tests/ci tests/pwa/install-plugin.test.ts`, `npx playwright test e2e/pages-base.spec.ts`.
- Live: https://gregswhiteaz.github.io/texaslimittrainer/ after the merge.

## Run metrics
Questions asked: 2 (auto-accepted) · assumptions logged: 7 · review rounds: 1 · judge rounds: 1 · gate runs: 4 · escalations: 0 · send-backs: 0 · changed lines: 444 (budget 340) · files: 10 plus changes.md.

## Known limitations and follow-ups
- decision-12 body is still empty. The decision CLI takes only a title, so the body needs a backlog decision edit outside a code story. Owner: orchestrator at finalisation. It should be a small task if not done then. [trainer]
- A-4: a newer push to main cancels an in-flight CI run, including a deploy. The newer run deploys if it is green. If it fails, the site stays on the last deployed green build.
- The no-request-to-`/favicon.ico` half of AC#4 needs a manual Chrome DevTools check (listed above).
- `deploy` re-checks only through `needs`. A new CI job added later and left out of `needs` fails the SPEC-01 "needs equals every other job" assertion, so it cannot be forgotten silently.

### Not tracked (infra, below the value bar)
- The mutation-style evaluator in `pages-deploy.acceptance.test.ts` runs only in the tooling group (on `.github/`, `tests/ci/` or README changes, and daily). A wording drift in `docs/ui/install.md` alone is caught within a day. It has caused no failure.

## Lessons for the factory (proposals — not applied)
- The code reviewer's report was not written to `reviews/round-1/code.json`, and the orchestrator had to write it. The reviewer prompt should insist on writing the file before it returns.
- The scope budget (340 lines) was missed by about 30%, mostly because the test evaluator and prettier re-padded a table were not estimated. The spec template could ask for a note when a table is likely to be re-flowed by the formatter.
- Live-site ACs (#1, #4, #6) cannot be proven before the merge. Specs for deploy stories could mark them as post-merge from the start. The judge could then use a "deferred" result instead of a PASS on a proxy.
