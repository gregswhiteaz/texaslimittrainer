# Spec: TASK-1.43 — Lift the temporary Dependabot major-version ignores when they are no longer needed

Status: READY (approved 2026-12-02)
Task: TASK-1.43 · Parent/epic: TASK-1 · Requirements: n/a · Dream: limit-holdem-trainer

## 1. Summary
TASK-1.36 added two semver-major `ignore` rules (`@types/node`, `typescript`) to `.github/dependabot.yml` as
an interim workaround; they also suppress major-only security PRs. This task labels each ignore with a comment
naming TASK-1.43 and its removal condition (AC#1), checks today whether that condition is met (AC#2: it is
not, see §3), and tightens the TASK-1.36 assertion so it compares the whole npm `groups`/`ignore` tail to one
exact expected block (AC#3). Config comments and one test edit only; no product code.

## 2. Scope
- In scope:
  - `.github/dependabot.yml`: one YAML comment line directly above each of the two `ignore` entries (exact text
    in §5). No key, value or ordering change.
  - `tests/ci/dependabot.acceptance.test.ts` (locked; approved cross-story edit, unlocked under its owners
    TASK-1.24 and TASK-1.36 — see D-3): in the third `it`, update the one fragment that spans the new comment
    line and append one exact-tail assertion.
  - AC#2 condition check recorded in this task (SPEC-03). Result today: NOT met → both ignores stay.
- Not doing:
  - Removing either ignore (condition not met on 2026-12-02; §3). If it becomes met before the build, the
    builder stops with `blocked.json` (§7) — removal then needs a re-spec.
  - README changes (`README.md:223-225` already says both majors are ignored and why; still true).
  - Touching the github-actions entry, schedules, groups, `exclude-patterns`, or the other two `it` blocks.
  - Updating `typescript-eslint` 8.73.0 → 8.74.0 or any dependency (Dependabot's job).
  - Creating the AC#2 tracker task (orchestrator, at Done; D-4).
- Scope budget: files=2, lines=30

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Each comment goes on its own line directly above its `- dependency-name:` item (inside `ignore:`), not as a trailing comment | yes | Conventional YAML; a trailing comment would make the `dependency-name` lines ~150 chars | Trailing `# …` on the `dependency-name` line; one comment above `ignore:` covering both (fails "next to each") |
| A-2 | Comment text names the check command for the typescript condition (`npm view typescript-eslint peerDependencies`) and does not quote today's peer range | yes | A quoted range goes stale; the command stays valid | Quote `<6.1.0` |
| A-3 | The existing fragment `toContain` assertions stay (one string updated to include the new comment line) and the exact-tail `toBe` is added alongside, rather than replacing them | yes | `doit.py` integrity fails a locked file whose assertion count drops (`doit.py:360-362`) and SKILL.md forbids deleting locked assertions even when redundant; the `toBe` is the binding whole-block check AC#3 asks for | Replace the four fragments with the single `toBe` (needs a user-approved assertion-count drop) |
| A-4 | The comments name TASK-1.43 (as AC#1 says) even though AC#2's proof may move to a tracker task | yes | AC#1 wording; the tracker can cite TASK-1.43 | Name the tracker ID instead (unknown until created) |

## 3. Current system
- `.github/dependabot.yml:22-33` — npm entry tail: `groups:` (`npm-minor-patch` with `update-types` +
  `exclude-patterns`; `typescript` group) then `ignore:` with `@types/node` (lines 30-31) and `typescript`
  (lines 32-33), both `update-types: ['version-update:semver-major']`. No comments in the file today. File ends
  with one trailing newline (Prettier-enforced).
- `tests/ci/dependabot.acceptance.test.ts:44-59` — TASK-1.36's `it('keeps @types/node and typescript on
  supported majors and groups typescript with typescript-eslint')`: five `expect`s, four of them `toContain`
  fragments. The fragment at lines 53-55 (`"    ignore:\n      - dependency-name: '@types/node'\n…"`) would
  break once a comment sits between `ignore:` and the `@types/node` item; the typescript fragment (56-58)
  still matches. Entries are split with `config.split(/^ {2}- /m)` (line 21/45); comment lines are indented 6
  spaces, so the split is unaffected. YAML is asserted as text, no parser (line 6).
- AC#2 condition, checked 2026-12-02:
  - `npm view typescript-eslint peerDependencies` → `typescript: '>=4.8.4 <6.1.0'` (latest 8.74.0; dist-tags
    have no v9).
  - `npm view typescript dist-tags` → `latest: '7.0.2'`, `beta: '7.1.0-beta'`. So no typescript-eslint
    release supports TypeScript 7 → typescript ignore stays.
  - `.nvmrc:1` = `22.18.0`; `package.json:6-8` engines `"node": ">=22.18.0"` → still Node 22 → `@types/node`
    ignore stays (`@types/node` latest is 26.6.11).
  - **Condition NOT met.** AC#2 stays unticked at Done; its proof moves to a tracker (D-4).
- Locked-test registry sweep (`locked_tests` in every `doit/*/state.json`):
  - `tests/ci/dependabot.acceptance.test.ts` is locked by **TASK-1.24** (hash `c4a6987a…`, already in
    `relock_pending` since the TASK-1.36 unlock of 2026-11-19) and **TASK-1.36** (hash `bfbed69d…` = current
    file). Both owners must be unlocked.
  - No other test file reads `.github/dependabot.yml`: `grep -rln dependabot tests scripts src .github` hits only
    this test (and `README.md`, which is not a test). `doit/TASK-1.50/spec-items.json:77` merely runs the file
    in a command; TASK-1.50 does not lock it.
- Tests run with Vitest (`package.json:13` `vitest run --coverage`); lint includes `prettier --check .`
  (`package.json:20`), which covers `.github/dependabot.yml` and the test (`.prettierignore` doesn't exclude them).
- Existing code to reuse:
  - `tests/ci/dependabot.acceptance.test.ts:10-16` → the `[...].join('\n')` constant style (`SCHEDULE`) for the
    expected tail constant.
  - `tests/ci/dependabot.acceptance.test.ts:45` → the existing `entries` split.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | AC#2 resolves as "condition not met": no ignore removed; AC#2 left unticked at Done with its proof moved to a tracker | Remove ignores now (would let TS 7 / @types/node 26 PRs open that break lint/types) | §3 evidence | no | n/a (task AC, external event) |
| D-2 | Exact-tail check = `entries[1].slice(entries[1].indexOf('    groups:\n'))` `toBe` the full expected block through EOF | Regex; YAML parser (new dependency) | npm is the last entry, so the slice is exactly the groups/ignore tail; no parser, matching the file's convention | no | n/a |
| D-4 | AC#2 proof moves to a tracker: at Done leave AC#2 unticked; the orchestrator creates one low-priority chore under TASK-1 with two ACs (remove the typescript ignore when a typescript-eslint release admits TypeScript 7; remove the @types/node ignore when .nvmrc/engines move above Node 22; each removal deletes its comment and updates NPM_TAIL and the matching fragment) | Keep TASK-1.43 open; drop AC#2 and rely on comments | Ignores suppress major-only security PRs, so the reminder must stay on the backlog | yes | Auto-accepted (Q-1, autopilot 2026-12-02; pending user review) |
| D-3 | Edit TASK-1.24/TASK-1.36's locked test: `doit.py unlock TASK-1.24 tests/ci/dependabot.acceptance.test.ts --reason "TASK-1.43 AC#3 (approved cross-story edit): exact npm groups/ignore tail; strengthen only"` and the same for `TASK-1.36`, before the builder starts | New test file | AC#3 names this file and states the edit is approved | yes | task AC#3 (approved cross-story edit) |

## 5. Design

### Files to create / modify
- `.github/dependabot.yml` — add two comment lines in the npm `ignore` list
- `tests/ci/dependabot.acceptance.test.ts` — exact-tail constant + assertion; update one fragment string

### Components, interfaces and data
Resulting npm tail of `.github/dependabot.yml` (from `    groups:` to EOF, exact, file ends with `\n`):

```yaml
    groups:
      npm-minor-patch:
        update-types: [minor, patch]
        exclude-patterns: [typescript, typescript-eslint]
      typescript:
        patterns: [typescript, typescript-eslint]
    ignore:
      # TASK-1.43: remove this ignore once .nvmrc and package.json "engines" move off Node 22.
      - dependency-name: '@types/node'
        update-types: ['version-update:semver-major']
      # TASK-1.43: remove this ignore once a typescript-eslint release supports TypeScript 7 (check: npm view typescript-eslint peerDependencies).
      - dependency-name: typescript
        update-types: ['version-update:semver-major']
```

Test changes, all inside the third `it` (name unchanged):
- Lines 53-55 fragment becomes
  `"    ignore:\n      # TASK-1.43: remove this ignore once .nvmrc and package.json \"engines\" move off Node 22.\n      - dependency-name: '@types/node'\n        update-types: ['version-update:semver-major']\n"`
  (same assertion, stricter text). All other existing `expect` lines unchanged.
- Add a module-level `NPM_TAIL` constant (the block above, `[...].join('\n') + '\n'`, like `SCHEDULE`) and one
  appended assertion:
  `expect(entries[1].slice(entries[1].indexOf('    groups:\n'))).toBe(NPM_TAIL);`
- Assertion count in the file rises by 1 (never falls).

### Rules and algorithms
- AC#2 removal rule (for the future tracker): typescript ignore goes when
  `npm view typescript-eslint peerDependencies` admits `7.x`; `@types/node` ignore goes when `.nvmrc` and
  `package.json` engines are on a Node major > 22. Each removal also deletes its comment line and updates
  `NPM_TAIL` and the matching fragment.

### Error handling and configuration
N/A — static config and a text assertion.

## 6. Behaviour specification

### SPEC-01: each major-version ignore carries a TASK-1.43 removal comment
- Verifies: AC#1
- Behaviour: Given `.github/dependabot.yml`, When the npm `ignore` list is read, Then the line directly above
  `      - dependency-name: '@types/node'` is
  `      # TASK-1.43: remove this ignore once .nvmrc and package.json "engines" move off Node 22.` and the line
  directly above `      - dependency-name: typescript` is
  `      # TASK-1.43: remove this ignore once a typescript-eslint release supports TypeScript 7 (check: npm view typescript-eslint peerDependencies).`
- Verification: acceptance `tests/ci/dependabot.acceptance.test.ts::Dependabot > keeps @types/node and typescript on supported majors and groups typescript with typescript-eslint`

### SPEC-02: the npm groups/ignore tail matches the exact expected block
- Verifies: AC#3
- Behaviour: Given the npm entry, When the third `it` runs, Then `entries[1]` from `    groups:\n` to EOF
  equals `NPM_TAIL` (§5) byte for byte, so any added, removed, reordered or re-valued line under `groups:` or
  `ignore:` fails the test; the other two `it` blocks pass unchanged and the file's `expect(` count is one
  higher than before.
- Verification: acceptance `tests/ci/dependabot.acceptance.test.ts::Dependabot > keeps @types/node and typescript on supported majors and groups typescript with typescript-eslint`

### SPEC-03: the lift condition is checked and, not being met, both ignores stay
- Verifies: AC#2
- Behaviour: Given 2026-12-02 registry state, When `npm view typescript-eslint peerDependencies`,
  `npm view typescript dist-tags`, `cat .nvmrc` and `grep -A2 '"engines"' package.json` are run, Then the
  typescript peer range excludes `7.x` while `latest` is `7.x`, and Node is 22 — so both `ignore` items remain
  (pinned by SPEC-02) and AC#2 is NOT ticked at Done; its proof moves to a tracker (D-4).
- Verification: command `npm view typescript-eslint peerDependencies && npm view typescript dist-tags && cat .nvmrc && grep -A2 '"engines"' package.json`

## 7. Edge cases
- Condition becomes met between spec and build (typescript-eslint ships TS 7 support, or Node moves): builder
  re-runs the SPEC-03 command first; if the typescript peer range admits 7.x or Node > 22, write `blocked.json`
  (removal is out of this spec's scope).
- Prettier rewriting the YAML comments or the TS constant: covered by `npm run lint` (`prettier --check .`).
- Comment lines and the entry split: comments are 6-space indented, `^ {2}- ` split unaffected (§3).
- Integrity of owners' locks: after the green build, `doit.py test-integrity TASK-1.24` and
  `test-integrity TASK-1.36` must be clean (relock on next gate; assertion count up, not down).
- Empty/concurrency/permissions: N/A — static file.

## 8. Security considerations
No inputs, secrets or new dependencies. Known residual risk (unchanged by this task): the two ignores also
suppress major-only Dependabot security PRs for `@types/node` and `typescript` (dev-only packages). The
comments make the removal condition visible; the tracker (D-4) keeps it on the backlog.

## 9. Non-functional
N/A — one extra string comparison in an existing test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: N/A — Dependabot runs on GitHub; comments don't change its behaviour
- New tests: none; `tests/ci/dependabot.acceptance.test.ts` third `it` → SPEC-01, SPEC-02. SPEC-03 → command.
- Judge scenario: `npx vitest run tests/ci/dependabot.acceptance.test.ts` passes; then temporarily delete one
  comment line (or change `semver-major` to `semver-minor`) in a scratch copy and confirm the exact-tail
  assertion fails; run the SPEC-03 command and confirm the condition is still unmet; `doit.py test-integrity`
  for TASK-1.24 and TASK-1.36 is clean.

## 11. Open questions
None. Q-1 resolved as (a), auto-accepted recommended option (autopilot, 2026-12-02; listed for user review in qa.md) — see D-4.

## 12. Clarifications log
See `doit/TASK-1.43/qa.md`.
