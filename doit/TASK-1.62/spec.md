# Spec: TASK-1.62 — Stabilise the WebKit last-config invalid-record e2e test

Status: READY (approved 2026-12-12, autopilot; Q-1 auto-accepted)
Task: TASK-1.62 · Parent/epic: TASK-1 · Requirements: n/a (guards TASK-2.10 REQ-012.1 / REQ-012.2) · Dream: tlh-fixes-and-prefs

## 1. Summary
`e2e/last-config.spec.ts:345` failed once on WebKit (CI run 49022653605). It expected one
`Last configuration could not be read` console error and got two. The cause is **a race in the test
harness, not a product bug**. The app reads the last configuration exactly once per page load. But the test
seeds the invalid record into IndexedDB while the *first* page's launch read may still be pending, and then
reloads. `launch()` returns as soon as the Home heading is visible. React runs that commit's passive effects,
including App's `readLastConfig` effect, one scheduler task later. When the page is slow, the test's
`seedMeta` write lands first. The pre-reload page then reads the invalid record and logs the error, and the
reloaded page logs it a second time. This task makes `reloadWithLast` flush the page's queued React work
before it seeds, so the old page's read always sees the store as it was. The exact count stays `1`. No
assertion is changed or removed, and nothing under `src/` changes.

## 2. Scope
- In scope (all in `e2e/last-config.spec.ts`, locked by TASK-2.10, so this needs Q-1):
  - `reloadWithLast` calls `flush(page)` (`e2e/support/paused-clock.ts:55-57`) before `page.evaluate(seedMeta, …)`.
  - `launch()` gets the opt-in forced-lag knob `TLH_E2E_MC_LAG=<ms>` already used by `installPausedClock`
    (`e2e/support/paused-clock.ts:76-78`). When the variable is set it adds the `delayMessageChannels` init
    script, so the race can be reproduced on demand (A-2).
  - A comment at the `toHaveLength(1)` line explaining why exactly one error is right: one read per page load,
    and only the reloaded page sees the invalid record.
  - The `import` of `flush` and `delayMessageChannels` from `./support/paused-clock` (that line already imports
    `axeWithPausedClock`, `e2e/last-config.spec.ts:5`).
- Not doing:
  - No change under `src/`. The app already does one read and logs one error per page load (§3). An "app fix"
    could not stop a page that was loaded before the record was written from reading it.
  - No assertion is removed, loosened or re-counted. `toHaveLength(1)` at `e2e/last-config.spec.ts:356` stays
    exactly `1`. It never becomes "at least 1", `> 0`, or `2`.
  - No change to `e2e/support/paused-clock.ts`, `playwright.config.ts`, retries, timeouts or CI workflows.
  - No new e2e journey or spec file. The 20x WebKit repeat (AC#1) and the forced-lag run are build/judge
    verification commands, not CI tests. `TLH_E2E_MC_LAG` is never set in `npm run e2e` or CI.
  - The other tests in the file get the flush too because they call `reloadWithLast`. Their assertions do not
    change.
- Scope budget: files=1, lines=20

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The flush is `flush(page)` (three chained `MessageChannel` hops), placed in `reloadWithLast` just before seeding, not in `launch()` | yes | The race matters only where the test writes to the store under a live app. React schedules passive effects through the MessageChannel scheduler (`node_modules/react-dom/cjs/react-dom-client.production.js:12931-12937`), so FIFO hops queued after the commit run after App's effect. That effect creates its readonly IndexedDB transaction in the same task, because `database()` returns the cached open promise (`src/storage/hand-store.ts:448-476`, `:477-478`). An IndexedDB readonly transaction created before `seedMeta`'s readwrite transaction does not see its write. TASK-1.60 used the same helper for the same kind of race (`doit/TASK-1.60/spec.md` A-1) | Put the flush in `launch()` (also works, but touches every test's start); reset `errors` on main-frame navigation (relies on protocol event order and hides rather than removes the race) |
| A-2 | `launch()` honours `TLH_E2E_MC_LAG` exactly like `installPausedClock` (`e2e/support/paused-clock.ts:76-78`): an integer > 0 adds `page.addInitScript(delayMessageChannels, lag)` before `page.clock.install` | yes | It lets the builder and judge reproduce the race on demand against the locked file unchanged, and follows an existing convention. Default unset means no behaviour change | Reproduce with an uncommitted temporary edit (not repeatable by the judge) |
| A-3 | The forced-lag proof uses `TLH_E2E_MC_LAG=50` | yes | Lag must exceed Playwright's round trip (visibility check returns → `evaluate(seedMeta)` → IndexedDB open). TASK-1.60 reproduced its race with 20 ms, and 50 ms gives margin | 20 ms |

## 3. Current system
- **Toolchain**: Playwright 1.65.1, Chromium and WebKit projects, `retries: 0`, service workers blocked
  (`playwright.config.ts:10-19`). Locked specs run against a production `vite build` served by `vite preview`
  on :4173 (`playwright.config.ts:26-31`). Scripts: `npm test`, `npm run lint`, `npm run typecheck`,
  `npm run format`, `npm run e2e` (`package.json:14`, `:19`, `:21-23`).
- **The test** (`e2e/last-config.spec.ts:345-370`):
  - It collects console errors from the start (`:348-351`), so errors from *both* page loads are counted.
  - `launch()` (`:111-116`) installs the clock, goes to `/`, and returns when the Home heading is visible.
  - `reloadWithLast()` (`:119-123`) runs `seedMeta` (`:92-107`, a fresh IndexedDB connection with a readwrite
    `put` to `meta/lastConfig`), then reloads.
  - `:356` asserts exactly one `LAST_READ_ERROR` (`:36`).
- **The app reads once per page load (why the second error is not an app bug)**:
  - The only reader is App's mount effect with `[]` deps and a `cancelled` guard on both branches
    (`src/ui/App.tsx:169-187`). The error is logged at `src/ui/App.tsx:180`. There are no other callers of
    `readLastConfig` in `src/` apart from the store (`src/storage/hand-store.ts:632-635`).
  - `AppRoot` mounts `App` once, when `launch === 'ready'` (`src/ui/AppRoot.tsx:120-127`). `launch` is set once
    per page load (`src/ui/AppRoot.tsx:79-104`).
  - StrictMode (`src/main.tsx:19`) double-runs effects only in development. e2e uses the production build. Even
    in development, the first run's `cancelled` flag would suppress its log.
  - Service workers are blocked in this spec's project config (`playwright.config.ts:15`), so no SW reload.
- **The race**: App mounts in the same commit that shows the Home heading. Its passive effects run one scheduler
  (MessageChannel) task later (`node_modules/react-dom/cjs/react-dom-client.production.js:12931-12937`).
  `launch()` can return and `seedMeta` can commit its write first. The pre-reload page then reads the invalid
  record (error 1), and the reloaded page reads it again (error 2). It passes locally (5/5) because the effect
  usually runs within Playwright's round trip. WebKit on a loaded CI runner is slower.
- **Locked-test ownership**: `e2e/last-config.spec.ts` is in `doit/TASK-2.10/state.json` `locked_tests`
  (owner **TASK-2.10**). That state also lists it in `relock_pending`, from earlier unlocks by TASK-2.11 Q-2,
  TASK-13.6 Q-4, TASK-2.25 Q-2 and TASK-13.8 Q-5. Its recorded sha (`eca862b7…`) is older than the file's current
  sha (`d11ad91d…`).
- Existing code to reuse:
  - `e2e/support/paused-clock.ts` → `flush(page)` (`:55-57`) and `delayMessageChannels(ms)` (`:208`), plus the
    env-knob pattern (`:76-78`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Fix the test harness and keep the exact count at 1. This is AC#3's second branch: the test explains why one error is right and asserts the exact count | App change; assert exactly 2; assert at least 1 | The app already does one read per load (§3). Asserting 2 would be just as flaky, because whether the old page sees the record depends on timing. "At least 1" is forbidden by AC#2 | yes | user (Q-1) |
| D-2 | Edit TASK-2.10's locked file: helper lines and a comment only, with no assertion touched. Unlock it under its owner first: `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.10 e2e/last-config.spec.ts --reason "TASK-1.62 Q-1: flush before seeding; exact count 1 kept"` | Put the fix in an unlocked support file | `launch`/`reloadWithLast` live inside the locked file, so there is no other place to fix them | yes | user (Q-1) |

## 5. Design

### Files to create / modify
- `e2e/last-config.spec.ts` — import `flush` and `delayMessageChannels`, add the lag knob in `launch()` and the
  flush in `reloadWithLast()`, and add the explanatory comment at `:356`.

### Components, interfaces and data
- `launch(page)`: first, `const lag = Number(process.env.TLH_E2E_MC_LAG); if (Number.isInteger(lag) && lag > 0)
  await page.addInitScript(delayMessageChannels, lag);`. The existing body follows unchanged.
- `reloadWithLast(page, value)`: `await flush(page);` and then the existing body unchanged
  (seed → reload → heading visible).
- The comment above `:356` says, in substance: "The app reads the last configuration once per page load. The
  flush in reloadWithLast lets the first page's read finish before the invalid record is written, so only the
  reloaded page logs the error."

### Rules and algorithms
- Ordering guarantee: commit (heading in DOM) → React posts its passive-effect task → `flush` posts 3 FIFO
  hops → the effect runs and creates the readonly transaction on `meta` → the hops finish → `seedMeta` opens
  and creates its readwrite transaction. IndexedDB orders overlapping transactions by creation, so the old
  page reads "no record" and logs nothing.

### Error handling and configuration
- `TLH_E2E_MC_LAG` is unset by default. Non-integer or ≤ 0 values are ignored (the same rule as
  `paused-clock.ts:77-78`).

## 6. Behaviour specification

### SPEC-01: The invalid-record journey passes 20 times in a row on WebKit
- Verifies: AC#1
- Behaviour: Given the fixed `e2e/last-config.spec.ts`, When the test "an invalid stored last configuration shows the defaults and the next start replaces it" runs 20 times in WebKit, Then all 20 pass. Each run sees exactly 1 `Last configuration could not be read` error, the defaults, and the 4-player record replacing it.
- Verification: acceptance `e2e/last-config.spec.ts::an invalid stored last configuration shows the defaults and the next start replaces it`, run as `npm run e2e -- e2e/last-config.spec.ts:345 --project=webkit --repeat-each=20` (exit 0, "20 passed")

### SPEC-02: The race is removed even on a deliberately slow page
- Verifies: AC#1, AC#3
- Behaviour: Given `TLH_E2E_MC_LAG=50` (every page MessageChannel message delivered 50 ms late), When the journey runs 5 times in WebKit, Then all 5 pass with exactly 1 error. The builder records in `build-log.md` the same command run with the `flush(page)` line temporarily removed (not committed). The expected result is a failure of `:356` with "Received length: 2", which confirms the cause. If it does not fail, the builder records that result and does not block.
- Verification: command `TLH_E2E_MC_LAG=50 npm run e2e -- e2e/last-config.spec.ts:345 --project=webkit --repeat-each=5` (exit 0)

### SPEC-03: The console-error count stays exact, so the check still fails when no error is logged
- Verifies: AC#2, AC#3
- Behaviour: Given the diff of `e2e/last-config.spec.ts` against the base commit, When it is inspected, Then it only adds lines: the import, the lag knob, `await flush(page);` and the comment. The line `expect(errors.filter((e) => e.startsWith(LAST_READ_ERROR))).toHaveLength(1);` is unchanged. No `toBeGreaterThan`, `toBeGreaterThanOrEqual`, `>= 1`, or count other than `1` is introduced. So 0 errors still fails (expected length 1, received 0). The comment states why exactly one read logs.
- Verification: command `git diff 83842dd2 -- e2e/last-config.spec.ts | grep -E '^-[^-]' ; test $? -eq 1 && grep -c "toHaveLength(1)" e2e/last-config.spec.ts` (no removed lines; the exact-count assertion is present)

### SPEC-04: The rest of the suite is unaffected
- Verifies: AC#1
- Behaviour: Given the change, When the whole of `e2e/last-config.spec.ts` runs in both browsers and the unit suite runs, Then every test passes.
- Verification: command `npm run e2e -- e2e/last-config.spec.ts` then `npm test` (run one after the other, in the foreground)

## 7. Edge cases
- Slow page / interruption: SPEC-02 (forced lag).
- Zero errors logged (product regression): still caught by the exact count (SPEC-03).
- Other tests in the file that call `reloadWithLast` with valid records: the flush only orders work and adds no
  assertions (SPEC-04).
- Concurrency with other launch reads (settings, action log, sessions): they are in the same passive-effect
  task, so the flush covers them too. N/A for new behaviour.
- Empty / boundary / permissions: N/A (no input or data-format change).

## 8. Security considerations
N/A. This is a test-only change with no new dependencies, input surfaces, secrets or randomness. The env knob is
read only by the Playwright runner.

## 9. Non-functional
- Flake rate: 0 failures in 20 WebKit repeats (SPEC-01) and in 5 forced-lag repeats (SPEC-02).
- Runtime: the flush adds one `page.evaluate` (a few ms) per `reloadWithLast` call. That is negligible next to the
  reload.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/last-config.spec.ts:345 --project=webkit --repeat-each=20`
- New tests: none (no new journey, per lean CI). `e2e/last-config.spec.ts` is edited (helpers only) → SPEC-01..04.
  The judge runs SPEC-01 and SPEC-02, inspects the diff for SPEC-03, then runs `npm run e2e` (full) and
  `npm test`, one after the other in the foreground.

## 11. Open questions
- Q-1 answered in qa.md: yes (auto-accepted).

## 12. Clarifications log
See `doit/TASK-1.62/qa.md`.
