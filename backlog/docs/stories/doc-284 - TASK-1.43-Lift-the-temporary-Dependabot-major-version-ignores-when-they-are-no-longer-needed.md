---
id: doc-284
title: >-
  TASK-1.43: Lift the temporary Dependabot major-version ignores when they are
  no longer needed
type: other
created_date: '2026-12-02T18:53:00Z'
updated_date: '2026-12-02T18:53:00Z'
---
# TASK-1.43: Lift the temporary Dependabot major-version ignores when they are no longer needed

Status: Done (AC#2 deliberately unticked) · Completed: 2026-12-02 · Epic: TASK-1 · Milestone: not recorded in artifacts · Requirements: n/a · Branch: doit/TASK-1.43

## What was asked
TASK-1.36 added two semver-major ignores (`@types/node`, `typescript`) to `.github/dependabot.yml` as a temporary workaround. This task: (AC#1) label each ignore with the condition for removing it, (AC#2) remove an ignore once its condition is met, (AC#3) tighten the TASK-1.36 test so the whole npm `groups`/`ignore` tail is compared exactly. Spec: doit/TASK-1.43/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Each comment sits on its own line directly above its `- dependency-name:` item | yes | Conventional YAML; trailing comments would make lines about 150 chars | Move to trailing comments or one comment above `ignore:` |
| A-2 | The typescript comment gives the check command (`npm view typescript-eslint peerDependencies`) and does not quote today's peer range | yes | A quoted range goes stale | Quote the range |
| A-3 | Existing `toContain` fragment assertions stay and the exact-tail `toBe` is added next to them | yes | doit integrity fails if a locked file loses assertions | Replace the fragments with the `toBe` (needs a user-approved count drop) |
| A-4 | Comments name TASK-1.43 as AC#1 says, even though the live reminder moves to TASK-1.61 | yes | AC#1 wording; tracker ID did not exist yet | Edit the comments to cite TASK-1.61 |

## Clarifications and decisions
- Q-1 (AC#2 cannot be proved today; where does its proof go?): auto-accepted option (a) under autopilot, not answered by the user. **Please review.** It creates a tracker task from a follow-up story, and the ignores also suppress major-only security PRs for these two dev dependencies.
- D-1: AC#2 resolves as "condition not met". No ignore is removed.
- D-2: exact-tail check = slice the npm entry from `    groups:\n` to end of file and `toBe` the full expected block (npm is the last entry, so no YAML parser is needed).
- D-3: edit the locked test through approved cross-story unlocks (TASK-1.24 and TASK-1.36 owners).
- D-4: AC#2 stays unticked and its proof moves to tracker TASK-1.61 (remove the typescript ignore when a typescript-eslint release admits TypeScript 7; remove the `@types/node` ignore when `.nvmrc`/engines move above Node 22).
- Recorded build deviation: `entries[1]?.slice(entries[1].indexOf(...))` instead of `entries[1].slice(...)`, because plain indexing fails `tsc` (TS2532, noUncheckedIndexedAccess). A missing entry gives `undefined`, so `toBe` still fails; the check is not weakened.

## What was built
- `.github/dependabot.yml` (modified): one comment line above each ignore item. No key, value or order changed. Ruby YAML parses head and base to identical data.
  - `@types/node`: `# TASK-1.43: remove this ignore once .nvmrc and package.json "engines" move off Node 22.`
  - `typescript`: `# TASK-1.43: remove this ignore once a typescript-eslint release supports TypeScript 7 (check: npm view typescript-eslint peerDependencies).`
- `tests/ci/dependabot.acceptance.test.ts` (modified, unlocked under TASK-1.24 and TASK-1.36, strengthen only): new `NPM_TAIL` constant, the `@types/node` fragment updated to include the comment, and one exact-tail `toBe` added. `expect(` count 15 to 16; nothing removed.
- Scope: 2 files, 22 changed lines. No product code and no new dependencies.
- AC#2 check, 2026-12-02: typescript-eslint peer range `>=4.8.4 <6.1.0` (latest 8.74.0, no v9); TypeScript latest 7.0.2; `.nvmrc` 22.18.0, engines `>=22.18.0`. Condition not met.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 comments | Acceptance test plus a direct read of the line above each item | PASS | Comments match the spec text exactly; one-character edits or deleting a comment fail the third `it` |
| SPEC-02 | AC#3 exact tail | Test run against real and mutated configs | PASS | Mutations (changed ignore, exclude pattern, comment text) fail the third `it`; the `toBe` at line 76 catches the comment-only mutation |
| SPEC-03 | AC#2 condition check | Manual / external | Not provable | Condition not met; proof moved to TASK-1.61 |

- `npm test`: 520 files passed, 12 skipped; 2045 tests passed, 69 skipped. `npm run typecheck` and `npm run lint` pass. The dependabot test file has 3 tests, all passing.
- Judge round 1: SPEC-01 and SPEC-02 PASS, SPEC-03 external. It was judged on local evidence only because GitHub Actions was down, so no branch CI result exists. `verdict.py` exits 1 because of the manual item.
- Gates: 5 runs (build-1 FAIL, build-2 FAIL, build-3 PASS, fix-4 FAIL, fix-5 PASS). Build-1 and build-2 failed from a coverage-directory lock clash with a concurrent `npm test`, not a test failure. Fix-4 failed after main was merged in, because `base_commit` was stale and the diff showed 213 lines and unrelated e2e files. Moving `base_commit` to the merge base (6f7e35af) fixed it.

## Review
One round, no blocking findings.

### Non-blocking review notes (deliberately not fixed)
- Security MINOR: the semver-major ignores also suppress any Dependabot security PR that is fixable only by a major bump. Both packages are dev-only and have no reachable path. Accepted residual risk, unchanged by this task and owned by TASK-1.61.
- Security NIT: both comments cite TASK-1.43, which is now closed. The removal conditions are self-explanatory, so this was left as is.
- Code NIT: `entries[1]?.slice(entries[1].indexOf(...))` mixes optional and plain access. It is correct and typechecks.

## How to try it
- `npx vitest run tests/ci/dependabot.acceptance.test.ts`
- `npm view typescript-eslint peerDependencies` and `npm view typescript dist-tags` re-check the removal condition.

## Run metrics
Questions: 1 (auto-accepted) · assumptions: 4 · review rounds: 1 · judge rounds: 1 · gate runs: 5 · escalations: 0 · changed lines: 22.

## Known limitations and follow-ups
- Both ignores remain, so TypeScript 7 and `@types/node` 26 PRs, including security-only majors, are not opened. TASK-1.61 owns lifting them.
- [trainer] TASK-1.61 (exists): remove the typescript ignore once a typescript-eslint release admits TypeScript 7, and the `@types/node` ignore once Node moves above 22. Each removal deletes its comment and updates `NPM_TAIL` and the matching fragment.
- No other follow-ups.

## Not tracked (infra, below the value bar)
- Local `npm test` runs concurrent with a gate collide on the coverage directory (gate-1 and gate-2 false failures). No real failure resulted.

## Lessons for the factory (proposals — not applied)
- The gate should recompute or warn about a stale `base_commit` after a merge of main into the branch. Here it produced a false FAIL with 213 changed lines.
- The builder should not run `npm test` while a gate is running. Two false gate FAILs came from the coverage-dir lock.
- Spec snippets should be typechecked against `noUncheckedIndexedAccess`; the spec's literal `entries[1].slice` could not compile.
- `verdict.py` exits 1 when only manual/external items remain, which looks like a failure. Consider a distinct exit code.
