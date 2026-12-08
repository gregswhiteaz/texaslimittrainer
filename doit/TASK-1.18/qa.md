# TASK-1.18 — Questions and answers (autopilot)

## Q-1: May this story edit earlier stories' locked tests (ci-jobs, workflow, branch-protection, install-plugin, pages-base e2e)?
Recommended: yes, exactly as listed in spec §5; every edit is additive or extends a pinned list, none weakens an assertion.
**Answer: auto-accepted (recommended)** — unlock each under its owning task with reason "TASK-1.18 Q-1" and note it on the owner task.

## Q-2: Published-URL wording in README.md and docs/ui/install.md
Recommended: the sentences in spec §11 (README "Install as an app" leads with the URL and keeps local steps; install.md intro gives the URL plus a Deployment paragraph; CI jobs table gains a deploy row; branch-protection text notes deploy is not a required check).
**Answer: auto-accepted (recommended)**

## Spec Detective notes
- Repo settings verified by the orchestrator via gh api before the run: Pages build_type "workflow"; environment github-pages with custom deployment branch policy `main` only (a second guard for AC#3 alongside the `if:`).
- decision-12 body stays empty (decision CLI takes only a title); out of scope for this code story.
