# Spec: TASK-3.30 — Make the slow 200-rapid-hands pace test survive the user busting

Status: READY
Task: TASK-3.30 · Parent/epic: TASK-3 · Requirements: REQ-007.2, REQ-024.3 (test only; no new requirement) · Dream: limit-holdem-trainer

## 1. Summary
The locked slow test `200 rapid hands with a folding user finish in under 60 minutes`
(`e2e/rapid-pace.spec.ts:312`) plays an always-folding user. That user loses about one blind per hand and goes
bust somewhere around hands 160–200. The "Out of chips" dialog then opens, and `toNextHand` waits forever for
`Deal next hand` or the next header (TASK-4.6 judge finding J-1-01, `doit/TASK-4.6/judge/round-1.json:31`).
This task teaches the test's hand-to-hand step to click **Rebuy** in that dialog, through the real UI, so the
run reaches hand 201. Every assertion, bound and count stays as it is.

## 2. Scope
- In scope (test-only, all in `e2e/rapid-pace.spec.ts`, a file locked by **TASK-3.13** and **TASK-3.27**):
  - Before the build, the orchestrator unlocks the file under both owners:
    `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-3.13 e2e/rapid-pace.spec.ts --reason "TASK-3.30: click Rebuy in the Out of chips dialog in the 200-hand slow test; no assertion changed"`
    and the same command with `TASK-3.27`. Both owners list the file in `locked_tests`
    (`doit/TASK-3.13/state.json`, `doit/TASK-3.27/state.json`). This follows the TASK-3.27 precedent
    (`doit/TASK-3.27/spec.md:38`, unlock recorded under the owner).
  - One new locator, `rebuyButton(page)`: the `Rebuy` button inside the dialog named `Out of chips`.
  - `toNextHand(page, n, holdMs)` also accepts the bust dialog as a way from hand n's result to hand n + 1's
    deal (rules in §5). It returns whether it rebought, and its doc comment says so.
  - The 200-hand test counts rebuys and adds `rebuys` to its existing `hands-per-hour` annotation.
- Not doing:
  - Any change to `src/`. The dialog, `rebuy`, `rebuyAndDeal` and the rebuy limit are correct as they are.
  - Loosening or removing any assertion. `n <= 200`, `Hand #201`, `200 * NEXT_HAND_DELAY_MS`, `HOUR_MS`,
    `handsPerHour >= 200`, `test.setTimeout(65 * 60_000)`, the 10 s `waitFor` timeouts and all constants stay.
    The test keeps its 6 `expect(` calls, and the file keeps its 27 `expect` occurrences. No new `expect`.
  - Pinning replay words for the 200-hand test (it stays on a random deal, `openNewGame(page, null)` at
    `:319`). Any seed still busts a folding user, because every orbit costs $6 of a $160 stack.
  - Any test-only product hook, stored-session seeding or stack editing. The user stays in chips only by
    clicking Rebuy.
  - Clicking `Leave table`, and handling the bust `Continue` button. `Continue` shows only over a held review
    (`src/ui/table/Table.tsx:535-538`), and a bust hand never opens one for this user (§5, D-2).
  - Moving helpers to `e2e/support/`, or changing `e2e/realistic-pace.spec.ts`, `playwright.config.ts`,
    `package.json` (the `e2e:slow` list already has this file) or CI.
  - Moving the test out of the opt-in slow group. It stays behind `TLH_SLOW_TESTS=1` (`:15`, `:316`).
- Scope budget: files=1, lines=30

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Before clicking Rebuy, the test waits `holdMs` (1 500 ms in the 200-hand test), as it already does before `Deal next hand` (`:191-193`). | yes | The rebought hand then still takes at least the 1.5 s next-hand pause, as every auto-dealt hand does (REQ-024.3). So `elapsedMs >= 200 * NEXT_HAND_DELAY_MS` keeps its meaning and is not passed through a shortcut. It costs about 1.5 s per bust. | Click Rebuy at once. The lower-bound check would still pass, with less margin and weaker meaning. |
| A-2 | The rebuy count goes into the existing `hands-per-hour` annotation as `rebuys` (for example `{"hands":200,"elapsedMs":…,"handsPerHour":…,"rebuys":1}`), and no assertion is made on it. | yes | The judge can see that the Rebuy path really ran in a pass. This adds no check, and the instructions forbid changing the check count. A random deal could, rarely, keep the user out of a bust (by winning an all-in from a blind). | A separate `rebuys` annotation; no record at all. |
| A-3 | AC#2's "three times in a row" is proved with one Playwright run using `--repeat-each=3 --workers=1` on the Chromium project, so the three runs are sequential. At least one of the three runs must show `rebuys >= 1`. If none does, the run is repeated until one does, and all extra runs must also pass. | yes | `--workers=1` makes the repeats consecutive, and one JSON report holds all three annotations. Chromium only, because the test skips WebKit (`:317`). | Three separate `npx playwright test` invocations. |

## 3. Current system
- `e2e/rapid-pace.spec.ts` (Playwright 1.65.1, `package.json`). Relevant parts:
  - `:13` `NEXT_HAND_DELAY_MS = 1500`, `:14` `HOUR_MS`, `:15` `SLOW` (skip unless `TLH_SLOW_TESTS=1`).
  - `:128` `dealNextButton` locator; `:178-182` `foldElseCheck` (Fold when enabled, otherwise Check).
  - `:184-196` `toNextHand(page, n, holdMs)`: waits up to 10 s for `Deal next hand` or the header
    `Hand #n+1`, clicks `Deal next hand` after `holdMs` if it is shown, then waits for the next header.
    Callers: `:287`, `:306` (holdMs 0, 10- and 5-hand slow tests) and `:325` (the 200-hand test, 1500).
  - `:312-342` the 200-hand test: random deal (`:319`), loop `n = 1..200` (`:323-326`), then 6 assertions
    (`:321`, `:331-332`, `:339-341`) and the `hands-per-hour` annotation (`:335-338`).
- The bust dialog: `src/ui/table/BustDialog.tsx:19-37`. It is a modal `<dialog>` (`showModal`) labelled by its
  `<h2>Out of chips</h2>`, with the buttons `Rebuy` and `Leave table`. Escape is ignored. Other e2e specs find
  it as `page.getByRole('dialog', { name: 'Out of chips' })` (`e2e/rebuy.spec.ts:32`,
  `e2e/bust-continue.spec.ts:30`).
- When it shows: `src/ui/table/Table.tsx:567-570`. A cash game where `userBusted(table)` and no review is
  held. Over a held review, the deal-next button reads `Continue` instead (`Table.tsx:535-538`, TASK-9.2).
- What Rebuy does: `useTableSession.ts:349-358` waits for the bust hand's record to be written, then
  `rebuyAndDeal` (`:96-99`) sets the stack to the buy-in and deals the next hand at once. The hand number goes up
  by one (`e2e/bust-continue.spec.ts:100-101`: Hand #13 → Rebuy → Hand #14). The rebuy limit is
  `MAX_SESSION_COUNT = 1_000_000_000` (`src/table/session.ts:457`, `:521`), so it cannot be reached in 200 hands.
- When a review opens: `src/table/review.ts:41-45`. Only when the user made a decision other than a single
  preflop fold.
- Locks: `e2e/rapid-pace.spec.ts` is in `locked_tests` of `doit/TASK-3.13/state.json` and
  `doit/TASK-3.27/state.json`. `doit.py unlock <ID> <file> --reason` adds the file to that task's
  `relock_pending` (`/Users/gregwhite/.claude/skills/doit/scripts/doit.py:468-475`).
- How tests run: `npm test` (Vitest, no e2e). `npm run e2e` (Playwright, Chromium + WebKit, web server on 4173,
  `playwright.config.ts`). `npm run e2e:slow` (`package.json:19`) sets `TLH_SLOW_TESTS=1` and includes this file.
- Existing code to reuse:
  - `e2e/realistic-pace.spec.ts:301-312` → the same pattern in another slow test: wait for `Rebuy` or the next
    header, click Rebuy if it is visible, then wait for the next header. Mirror it inside `toNextHand`.
  - `e2e/rebuy.spec.ts:32` / `e2e/bust-continue.spec.ts:30` → the `Out of chips` dialog locator; scope the
    `Rebuy` button to it with `{ name: 'Rebuy', exact: true }`.
  - The existing `toNextHand` `.or(...).first().waitFor({ timeout: 10_000 })` race (`:190`) → extend it and do
    not add a second wait loop.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Rebuy through the real dialog inside `toNextHand`, so every caller handles a bust the same way. | A new helper used only by the 200-hand test; seed a stored session with a big stack; pin a seed; a product hook. | AC#1 says "handles the Rebuy dialog (rebuys)". The task bars test-only product hooks, and stack seeding would not be real play. A pinned seed cannot stop the blinds from busting a folding user. The other two callers never bust (10 and 5 hands from $160), so the change does nothing for them. | no (dictated by AC#1) | n/a |
| D-2 | Do not handle the bust `Continue` button. | Handle `Continue`, then `Rebuy`. | This user's stack reaches $0 only when a blind puts the user all-in (a fold or check never costs more than the blind already posted). An all-in user makes no decision, so `opensReview` is false (`src/table/review.ts:41-45`) and the dialog shows directly (`Table.tsx:568`). The template rule is to add no branch for a case that cannot occur. | no | n/a |
| D-3 | Edit the locked file after `doit.py unlock` under both owners, TASK-3.13 and TASK-3.27. | Copy the test into a new unlocked file. | A copy would leave the stalling locked test in `e2e:slow`. The task is to fix that test. | no (the task's own subject) | n/a |

## 5. Design

### Files to create / modify
- `e2e/rapid-pace.spec.ts` — `rebuyButton` locator; `toNextHand` handles the bust dialog and returns whether it
  rebought; the 200-hand test counts rebuys into its annotation.

### Components, interfaces and data
- `const rebuyButton = (page: Page) => page.getByRole('dialog', { name: 'Out of chips' }).getByRole('button', { name: 'Rebuy', exact: true });`
- `async function toNextHand(page: Page, n: number, holdMs: number): Promise<boolean>`. It resolves `true` if it
  clicked Rebuy and `false` otherwise. On a timeout it throws, as it does today (Playwright `TimeoutError`).
  The callers at `:287` and `:306` ignore the result.
- In the 200-hand test: `let rebuys = 0;` and `if (await toNextHand(page, n, NEXT_HAND_DELAY_MS)) rebuys += 1;`.
  The annotation description becomes
  `JSON.stringify({ hands: 200, elapsedMs: Math.round(elapsedMs), handsPerHour, rebuys })`.

### Rules and algorithms
`toNextHand(page, n, holdMs)`:
1. `next` = header ending `Hand #${n + 1}` (unchanged).
2. Wait up to 10 s for the first of `dealNextButton`, `rebuyButton` or `next`.
3. If `dealNextButton` is visible: wait `holdMs` if it is > 0, then click it (unchanged).
   Else, if `rebuyButton` is visible: wait `holdMs` if it is > 0, then click it, and remember `true`.
   Else (`next` already shown by the auto-deal), do nothing.
4. Wait up to 10 s for `next` (unchanged), and return the remembered value.

Worked example (from the TASK-4.6 judge runs): the user's stack hits $0 when hand 168 ends. The `Hand over`
status shows, `nextTurn` returns `'done'`, and `toNextHand(page, 168, 1500)` sees the `Out of chips` dialog. It
waits 1.5 s, clicks Rebuy, the stack becomes $160, and the header shows `Hand #169`. It returns `true`, so
`rebuys = 1`. Hands 169–200 then play as before, the header reaches `Hand #201`, and the six assertions run
unchanged.

### Error handling and configuration
- If neither a button nor the next header shows within 10 s, `waitFor` throws, as it does today. The test then
  fails fast instead of hanging until the 65-minute timeout.
- No new configuration. The slow skip (`:316`), the Chromium skip (`:317`) and `test.setTimeout(65 * 60_000)` are
  unchanged.

## 6. Behaviour specification

### SPEC-01: A busted folding user rebuys and the run reaches hand 201
- Verifies: AC#1
- Behaviour: Given `TLH_SLOW_TESTS=1`, Chromium, a new default game (6-max, $4/$8, $160 buy-in, random deal) and
  the always-folding user, When the user's stack reaches $0 at the end of any hand n < 200 and the
  `Out of chips` dialog opens, Then the test waits 1 500 ms, clicks `Rebuy` in the dialog, the header shows
  `Hand #n+1`, and the loop goes on. The header reaches `Hand #201`, all six existing assertions pass, and the
  `hands-per-hour` annotation carries `rebuys` (>= 1 when a bust happened). The test never stalls at the dialog.
- Verification: acceptance `e2e/rapid-pace.spec.ts::200 rapid hands with a folding user finish in under 60 minutes`

### SPEC-02: Three consecutive local passes with no assertion loosened
- Verifies: AC#2
- Behaviour: Given the fixed file, When the builder (and then the judge) runs the 200-hand test 3 times in a row
  locally on Chromium, Then 3 of 3 pass, and at least one run's annotation shows `rebuys >= 1` (A-3). Also,
  `git diff <base_commit> -- e2e/rapid-pace.spec.ts` changes no `expect(` line and no constant. Inside the
  200-hand test, `n <= 200`, `'Hand #201'`, `65 * 60_000`, `200 * NEXT_HAND_DELAY_MS`, `HOUR_MS` and
  `toBeGreaterThanOrEqual(200)` are byte-identical. `grep -o "expect[.(a-zA-Z]*" e2e/rapid-pace.spec.ts | wc -l`
  prints `27`, as before. The builder records the three results and the `rebuys` values in the build log.
- Verification: command `TLH_SLOW_TESTS=1 PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/rapid-200.json npx playwright test e2e/rapid-pace.spec.ts -g "200 rapid hands" --project=chromium --repeat-each=3 --workers=1 --reporter=list,json` (exit 0, 3 passed). Then `git diff de07c1934c59558c8e173dc8b3ae2396e52b9273 -- e2e/rapid-pace.spec.ts` and the `grep … | wc -l` count above. The run takes about 30 minutes or more, so start it in the background.

### SPEC-03: The other rapid-pace tests are unaffected
- Verifies: AC#2
- Behaviour: Given the fixed file, When the every-push e2e run executes `e2e/rapid-pace.spec.ts` without
  `TLH_SLOW_TESTS`, Then the two paused-clock tests pass in Chromium and WebKit, and the three slow tests are
  skipped with `timing check: run npm run e2e:slow`. Lint and typecheck are clean.
- Verification: command `npx playwright test e2e/rapid-pace.spec.ts && npm run lint && npm run typecheck`

## 7. Edge cases
- Bust before hand 200 (the normal case, around hands 160–200): SPEC-01.
- No bust in 200 hands (the user wins an all-in from a blind): `toNextHand` never sees the dialog,
  `rebuys = 0`, and the test passes as before. A-3 then asks for another run that does show a rebuy.
- Two busts in one run: the rule is per hand, so each bust is handled. It cannot happen in practice, because
  $160 lasts about 160 hands at roughly $1 of blinds per hand.
- Bust over a held review (`Continue`): cannot occur for this user (D-2).
- Rebuy limit reached: cannot occur (`MAX_SESSION_COUNT = 1e9`, `src/table/session.ts:457`).
- Hand 200 itself is the bust hand: `toNextHand(page, 200, …)` rebuys, and hand 201 is dealt, so its header
  exists. Covered by the same rule (SPEC-01).
- Rebuy write failure (`useTableSession.ts:351-357` does nothing after a failed write): the next-header wait
  throws after 10 s and the test fails. That is a real product failure, so it is reported, not hidden.
- Interruption, concurrency, permissions, invalid input: N/A. This is a single scripted browser session.

## 8. Security considerations
N/A. The change is test-only. It adds no new input, dependency, secret, storage or network use, and no
randomness (the deal stays the app's own random code). The test's same-origin checks are unchanged.

## 9. Non-functional
- Pace bound unchanged: 200 hands in `< 3 600 000 ms` and `>= 200` hands per hour, measured by header
  timestamps (`:329-341`). A rebuy adds about 1.5 s (A-1).
- The test stays opt-in. It is skipped in `npm run e2e` and CI pushes, and runs only with `TLH_SLOW_TESTS=1`
  (`npm run e2e:slow`).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `TLH_SLOW_TESTS=1 npx playwright test e2e/rapid-pace.spec.ts -g "200 rapid hands" --project=chromium --repeat-each=3 --workers=1 --reporter=list,json` (with `PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/rapid-200.json`; run it in the background, about 30+ min)
- New tests: none. The changed test is `e2e/rapid-pace.spec.ts::200 rapid hands with a folding user finish in under 60 minutes` → SPEC-01, SPEC-02.
  `npx playwright test e2e/rapid-pace.spec.ts` (every-push tests) → SPEC-03.
- Judge's end-to-end scenario:
  1. Run the Run command. Expect 3 passed. In the JSON report, read each run's `hands-per-hour` annotation:
     `handsPerHour >= 200` and `elapsedMs < 3600000` in each, and `rebuys >= 1` in at least one.
  2. By hand: `npm run build && npm run preview -- --port 4173`, open http://localhost:4173, New game, Start
     game, and fold until bust (or check that the `Out of chips` dialog shows `Rebuy` and `Leave table`). Click
     Rebuy and see the stack at $160 and the next hand number. This confirms the button the test clicks.
  3. Diff the file against base `de07c193` and confirm that no assertion, constant or bound changed and that
     the `expect` count is 27.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-3.30/qa.md`.
