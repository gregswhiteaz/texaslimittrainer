# Spec: TASK-13.11 — Prove every screen passes automated accessibility checks

Status: READY (no questions; 2026-12-02)
Task: TASK-13.11 · Parent/epic: TASK-13 · Requirements: REQ-057 (REQ-057.1), REQ-061 (REQ-061.1) · Dream: limit-holdem-trainer

## 1. Summary
One Playwright spec, `e2e/a11y-sweep.spec.ts`, walks the app through 24 screens, dialogs and states in Chromium
and WebKit. At each one it runs axe (zero serious or critical violations allowed) and the play-money text check.
It runs inside the default `npm run e2e`, so CI fails on any violation. It also checks that every entry of
`e2e/support/screen-list.ts` was swept, so a screen added later (Statistics, Settings and the sit-and-go screens
are already listed) must be added to the sweep too. We measured first: today every state has zero serious or
critical violations in both browsers. So this task adds tests and docs only. No product code changes.

## 2. Scope
- In scope:
  - `e2e/support/a11y-sweep.ts` (new): `checkState(page, state, clock)` runs axe plus the play-money text check
    and names the state in any failure. `sweptScreenIds(states)` maps swept state ids to SCREEN_LIST ids.
  - `e2e/a11y-sweep.spec.ts` (new, acceptance): the launch states (splash loading, splash load error, Home first
    use, Home update notice, migration error), one full session flow (every other AC#1–AC#3/AC#7 state plus
    every SCREEN_LIST entry), and two fixture tests (unlabelled button, Deposit button).
  - `tests/ci/a11y-sweep.acceptance.test.ts` (new): the sweep is part of the default `npm run e2e`, so the CI
    e2e jobs run it in both projects.
  - `docs/ui/accessibility.md` (new): what the sweep covers, the failure messages, how to add a state.
  - `e2e/support/screen-list.ts`: the header comment also names the accessibility sweep (comment only).
- Not doing:
  - No product (`src/`) change. The measurement found nothing to fix (§3 "Measurement").
  - No change to `playwright.config.ts`, `package.json`, `.github/workflows/ci.yml`, `e2e/support/axe.ts`,
    `e2e/support/paused-clock.ts`, `SCREEN_LIST` values or any locked test.
  - No sweep on port 4174 (the CSP build) or 4175/4176 (the update server). See D-1.
  - Story-owned states stay with their own stories and specs: the storage warning (E12-S09), sit-and-go
    in-play states (level header, finish, results), Statistics with data, and settings-save failures. The sweep
    covers each SCREEN_LIST entry in one representative state.
  - No manual WCAG audit and no rules beyond axe's default rule set (the impact gate is serious/critical, as
    in `e2e/support/axe.ts:4`).
  - No new Table timers and no speed or scale assertions.
- Scope budget: files=5, lines=480

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | AC#4's "test build" is a fixture page loaded with `page.setContent` in the sweep spec. It goes through the same `checkState` the real states use. | yes | Same pattern as the locked play-money fixture (`e2e/play-money.spec.ts:194-205`) and `e2e/axe-helper.spec.ts:10`. A real build flag would ship a test hook. | A Vite env flag that renders an unlabelled button (adds product code and a build). |
| A-2 | The Home update notice is reached on the 4173 build by changing the stored `meta/appVersion` record to `{ version: '0.0.1' }` and reloading. Home then shows `Updated to version 0.0.0`. | yes | `checkUpdate` shows the notice whenever the stored version differs from `APP_VERSION` (`src/pwa/update-notice.ts:10-17`, `vite.config.ts:14`). The update server (4175/4176) needs service workers and the CSP, and axe already runs there in `e2e/update.spec.ts:295`. Measured: works in both browsers. | Run this state on the update server. |
| A-3 | The ending screen (SCREEN_LIST `ending`) is held open for axe by holding the `hands,reports,sessions` write with `holdSessionsWrite`/`armSessionsHold`. | yes | Same hold as `e2e/end-session-hardening.spec.ts:120-135`. The play-money spec only captures its text in passing (`e2e/play-money.spec.ts:57-78`), which axe can't do. Measured: works in both browsers. | Skip `ending` in the sweep (the screen-list coverage check would then need an exception). |
| A-4 | The page-text reader (`collectText`) and the migration-failure seed helpers (`breakCursorUpdate`, `seedV5`, `threeHands`) and the splash `installUnloadableStrategy` are copied into the new files with a "copied from … (locked)" comment. They are not exported from the locked specs. | yes | Locked specs can't be edited to export them. Copies with a source note are the existing convention (`e2e/support/paused-clock.ts:228`, `e2e/migration-failure.spec.ts:8`). | Move them into support modules and import them from the locked specs (would edit locked tests). |
| A-5 | The sweep runs on every push (inside `npm run e2e`), not opt-in. | yes | AC#5 requires it. Measured: about 9.4 s wall time for both browsers locally (4 workers). The session flow takes 5.5 s in Chromium and 6.9 s in WebKit, the launch states 1.9 s / 2.9 s. Each axe scan takes 150–450 ms. CI already shards e2e 2 ways per browser (`.github/workflows/ci.yml:24-26`). | `e2e:slow` (contradicts AC#5). |
| A-6 | The splash loading state is held with `delayWorkerReplies(10_000)`, not 2 000 as in `e2e/splash.spec.ts:99`. After the check the test asserts that the progressbar is still shown, so the scan really ran on the splash. | yes | On a slow CI runner the axe scan plus text read (up to 450 ms locally) must finish inside the hold. 10 s leaves a wide margin, and the test never waits for Home. | Keep 2 000 ms. |

## 3. Current system
- Toolchain: TypeScript strict, React 19, Vite 8, Vitest 5, Playwright 1.65.1 with `@axe-core/playwright`
  4.14.0 (`package.json:30-31`). `npm run e2e` = `playwright test` (`package.json:19`). It matches
  `e2e/**/*.spec.ts` in projects `chromium` and `webkit` (`playwright.config.ts:6-7,17-20`).
- Servers (`playwright.config.ts:21-48`): 4173 = CSP-free production build (every spec except two), 4174 =
  production build with the CSP (only `e2e/privacy.spec.ts`, `e2e/launch-speed.spec.ts`), 4175/4176 = update
  server (TASK-13.8). The CSP is `script-src 'self'; style-src 'self'; worker-src 'self'`
  (`tools/privacy/csp-plugin.ts:4-5`), so `blob:` workers are blocked on 4174.
- CI: the `e2e` job runs `npm run e2e -- --project=${{ matrix.project }} --shard=${{ matrix.shard }}/2` for
  `project: [chromium, webkit]` (`.github/workflows/ci.yml:17-26,80`). The locked
  `tests/ci/ci-jobs.acceptance.test.ts:144-175` already asserts this.
- axe: `expectNoSeriousAxeViolations(page)` throws `axe: <n> serious/critical violation(s)` followed by one
  `- <rule> (<impact>): <help> — <target>` line per violation (`e2e/support/axe.ts:10-20`).
  `axeWithPausedClock(page)` gives axe worker timers under a paused clock. It uses a `blob:` worker
  (`e2e/support/paused-clock.ts:192-235`).
- Screen registry: `SCREEN_LIST` (`e2e/support/screen-list.ts:8-22`), 13 ids. Kept complete by the locked
  `tests/ui/screen-list.acceptance.test.ts:12-33`. The locked `e2e/play-money.spec.ts:92-191` walks it and fails
  if any id is unvisited. Adding ids to `SCREEN_LIST` would break that locked spec, so the new states live only
  in the sweep (D-2).
- Play-money: `realMoneyOffers(text)` (`e2e/support/play-money.ts:36`). The text reader `collectText` is private
  to `e2e/play-money.spec.ts:45-55`.
- Recipes reused (all measured working, see below): seeded bust session `e2e/play-money.spec.ts:33-43`, write
  fault `e2e/support/write-faults.ts:20,63`, illegal-bot fault `e2e/support/fault-injection.ts:25,92` with the
  fold loop of `e2e/error-recovery.spec.ts:104-120`, migration failure `e2e/migration-failure.spec.ts:22-58,
  100-133`, unloadable strategy `e2e/splash.spec.ts:30-46`, review panel close `src/ui/table/ReviewPanel.tsx:50`.
- Existing code to reuse:
  - `e2e/support/axe.ts` → `expectNoSeriousAxeViolations` (real-clock states).
  - `e2e/support/paused-clock.ts` → `axeWithPausedClock`, `runUntil`, `runUntilMyTurn`, `delayWorkerReplies`.
  - `e2e/support/play-money.ts` → `realMoneyOffers`.
  - `e2e/support/screen-list.ts` → `SCREEN_LIST`, `ScreenId` (coverage check).
  - `e2e/support/hand-records.ts` → `seedStoredSessions`, `header`, `handOver`, `playToResult`.
  - `e2e/support/hold-writes.ts` → `holdSessionsWrite`, `armSessionsHold`, `sessionsHoldState`,
    `releaseSessionsHold`.
  - `e2e/support/write-faults.ts` → `installWriteFaults`, `armWriteFault`.
  - `e2e/support/fault-injection.ts` → `installFaults`, `armFault`.
  - `e2e/support/table-harness-bundle.ts` → `stubReplayWords`.
  - `tests/support/stat-records.ts` → `statRecords`, `mixedGrades` (legacy hands for the migration failure).
  - `src/ui/table/SaveFailedDialog` → `SAVE_FAILED_HEADING`. `src/ui/error/ErrorScreen` → `ERROR_HEADING`.

### Measurement (2026-12-02, before any change)
A throwaway sweep (scratchpad, same 4173 build and `playwright.config.ts` projects) ran
`expectNoSeriousAxeViolations` or `axeWithPausedClock`, plus `realMoneyOffers`, on these 24 states:
splash loading, splash load error, Home first use, Home update notice, migration error, Home with Resume,
Statistics, Settings, reset dialog, Game Config (Cash), Game Config (Sit-and-go), end-session dialog, Settings
overlay, last-hand-not-saved dialog, bust/rebuy dialog, Table on my turn, hint open, Leave-mid-hand dialog,
review open, review closed, ending, Session Report, Home with snapshot, unexpected error.
Result in both Chromium and WebKit: **0 serious or critical violations, 0 real-money matches** in every state.
There are no fixes to make and no product `ask` items. Timing is in A-5.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The sweep runs on 4173, the CSP-free production build. | 4174 (CSP build); split between servers. | The Table states need the paused clock with `axeWithPausedClock`, and the splash states need `delayWorkerReplies` and a failing advice worker. All three use `blob:` workers, which the CSP blocks on 4174 (WebKit even with bypassCSP, `playwright.config.ts:24-27`). On 4174 the Table would run on real timers with bots acting during the scan (flaky). The only difference between the builds is the CSP `<meta>` (`vite.config.ts:11`, `tools/privacy/csp-plugin.ts:10-20`). `e2e/privacy.spec.ts:194-277` proves a full session on 4174 reports no CSP violation, so nothing renders differently there. axe on a CSP build is already covered by `e2e/update.spec.ts:295`. Decision-10: nothing is deployed, and the locally served build is the product. | no | n/a |
| D-2 | The sweep keeps its own state ids, `<screen-id>` or `<screen-id>:<variant>`, plus `splash:*`, `migration-error` and `unexpected-error`. It asserts that every `SCREEN_LIST` id is the prefix of at least one swept state. `SCREEN_LIST` itself stays unchanged. | Add splash/error screens to `SCREEN_LIST`. | Adding ids to `SCREEN_LIST` would fail the locked play-money spec's "every id visited" assertion (`e2e/play-money.spec.ts:188-189`). The prefix rule makes the sweep fail as soon as a new screen is registered but not swept. That is the "route list picks them up" requirement in the task description. | no | n/a |
| D-3 | Each state runs axe first, then the play-money check. Failure messages: `Accessibility check failed on <state>:\n<axe message>` and `Play-money check failed on <state>: "<match>", …`. | Collect all failures and report at the end. | Fail-fast names the first broken state and rule, which is what AC#4 asks. The play-money wording matches `e2e/play-money.spec.ts:80-86` and `docs/ui/play-money.md`. | no | n/a |

## 5. Design

### Files to create / modify
- `e2e/support/a11y-sweep.ts` — `checkState`, `sweptScreenIds`, `pageTexts` (copied `collectText`).
- `e2e/a11y-sweep.spec.ts` — the sweep (acceptance, locked after the first green build).
- `tests/ci/a11y-sweep.acceptance.test.ts` — the sweep is part of the default `npm run e2e` in both projects.
- `docs/ui/accessibility.md` — user/maintainer doc.
- `e2e/support/screen-list.ts` — header comment only: "the play-money check and the accessibility sweep
  (e2e/a11y-sweep.spec.ts) visit each".

### Components, interfaces and data
`e2e/support/a11y-sweep.ts`:
```ts
export type SweepClock = 'paused' | 'real';
/** Runs in the page (copied from e2e/play-money.spec.ts, locked): body innerText, every <option>'s text, the
 *  aria-label, aria-description, title, alt and placeholder attributes, and every <input> value. */
export function pageTexts(): string[];
/** axe (axeWithPausedClock when clock is 'paused', else expectNoSeriousAxeViolations), then
 *  realMoneyOffers over pageTexts(). Rejects with the D-3 messages; resolves when both pass. */
export async function checkState(page: Page, state: string, clock: SweepClock): Promise<void>;
/** The SCREEN_LIST ids that are the part before ':' of at least one state, in SCREEN_LIST order. */
export function sweptScreenIds(states: readonly string[]): ScreenId[];
```
`checkState` wraps the axe call: `catch (e) { throw new Error(\`Accessibility check failed on ${state}:\n${e.message}\`) }`.
For play money it throws `Play-money check failed on ${state}: ${matches.map(m => \`"${m}"\`).join(', ')}` when
`[...new Set(texts.flatMap(realMoneyOffers))]` is non-empty.

`e2e/a11y-sweep.spec.ts` tests (each in both projects, default viewport 1280×720 from the config):
1. `splash while loading and after a load error` (real clock): (a) `addInitScript(delayWorkerReplies, 10_000)`,
   goto `/`, progressbar visible → `checkState(page, 'splash:loading', 'real')`, then the progressbar still
   has count 1. (b) A fresh page in a new context with `installUnloadableStrategy` (copied from
   `e2e/splash.spec.ts:30-46`) → Retry button visible → `splash:load-error`.
2. `Home on first use and with the update notice` (real clock): goto `/`, menu not `data-paused="loading"`,
   text `No sessions yet — start a new game to begin training.` visible → `home:first-use`. Then
   `page.evaluate` puts `{ version: '0.0.1' }` under key `appVersion` in store `meta` of `tlh-trainer` (opened
   without a version), reload, `getByRole('status')` has text `Updated to version 0.0.0` → `home:update-notice`.
3. `migration error screen` (real clock): copies of `breakCursorUpdate`, `seedV5` and `threeHands`
   (`e2e/migration-failure.spec.ts:22-58,100-118`). Seed on a routed blank page, add the init script, goto `/`,
   h1 `Your data could not be updated` → `migration-error`.
4. `every screen and dialog of a session` (paused clock, `test.setTimeout(120_000)`). Init scripts:
   `stubReplayWords` with `[0x9e3779b9, 1, 2, 3]`, `installWriteFaults`, `installFaults`, `holdSessionsWrite`.
   Seed the bust session of `e2e/play-money.spec.ts:33-43` (user seat 5 on $4, button 3, hand 13). Order and
   state ids (all `'paused'`):
   `home:resume` → `statistics` → `settings` → `reset-data-dialog` (Cancel) → `game-config:cash` → check
   radio `Sit-and-go` → `game-config:sit-and-go` → check `Cash game` → Start game → `end-session-dialog` (Cancel,
   ← Home) → Resume, header `Cash · 6 players · $4/$8 · Hand #13` → Settings button → `settings-dialog` (Close) →
   `armWriteFault(page, 'hands', 1)`, `runUntil` hand over → dialog `SAVE_FAILED_HEADING` →
   `save-failed-dialog` → Retry → dialog `Out of chips` → `bust-dialog` → Rebuy, header Hand #14 →
   `runUntilMyTurn` → `table:my-turn` → Hint, `#hint-card [data-part="hint-action"]` matches
   `/^Recommended: \S/` → `table:hint` → Leave table → dialog `Leave now? Your hand will be folded.` →
   `leave-dialog` (Cancel) → `playToResult(page, 14, slice, { play: 'call' })`, complementary
   `Hand #14 review` visible → `table:review-open` → click `Close review`, the complementary has count 0 →
   `table:review-closed` → `armSessionsHold(page, ['hands', 'reports', 'sessions'])`, Leave table, hold state
   `held`, `main[aria-busy="true"]` visible → `ending` → `releaseSessionsHold`, h1 `Session report` →
   `session-report` → `Back to Home`, region `Last session` visible → `home:snapshot` → New game → Start game,
   header ends `Hand #1` → `armFault(page, 'illegal-bot')` → `runUntil` h1 `ERROR_HEADING` (folding or
   checking at the user's turns, as in `e2e/error-recovery.spec.ts:104-120`) → `unexpected-error`.
   Finally `expect(sweptScreenIds(states)).toEqual(SCREEN_LIST.map((e) => e.id))`, where `states` is the list of
   ids checked in this test.
5. `a fixture screen with an unlabelled button fails naming the screen and the rule`: `page.setContent` of
   `<html lang="en"><head><title>Fixture</title></head><body><main><h1>Fixture</h1><button type="button"></button></main></body></html>`.
   `checkState(page, 'fixture-unlabelled-button', 'real')` rejects with exactly
   `Accessibility check failed on fixture-unlabelled-button:\naxe: 1 serious/critical violation(s)\n- button-name (critical): Buttons must have discernible text — button`.
   The same page with `<button type="button">Deal next hand</button>` resolves.
   (Dry-run on 4173 in both browsers: the axe lines are exactly as shown, and the labelled button passes.)
6. `a fixture screen with a Deposit button fails the play-money check naming the screen`: the same shell with
   `<button type="button">Deposit</button>` → rejects with exactly
   `Play-money check failed on fixture-deposit: "Deposit"`.

`tests/ci/a11y-sweep.acceptance.test.ts` (Vitest, reads files as text like `tests/ci/ci-shards.acceptance.test.ts:11-17`):
- `package.json` `scripts.e2e` is exactly `playwright test`. `scripts['e2e:slow']` does not contain `a11y-sweep`.
- `playwright.config.ts` contains `testDir: './e2e'` and `testMatch: '**/*.spec.ts'`, and both
  `name: 'chromium'` and `name: 'webkit'` projects.
- `.github/workflows/ci.yml` contains `project: [chromium, webkit]` and
  `run: npm run e2e -- --project=${{ matrix.project }} --shard=${{ matrix.shard }}/2`.
- `e2e/a11y-sweep.spec.ts` exists and contains none of `TLH_SLOW_TESTS`, `test.skip`, `test.fixme`,
  `test.only`, `.skip(`, `.fixme(`.

### Rules and algorithms
- `sweptScreenIds(['home:resume', 'splash:loading', 'table', 'table:hint'])` → `['home', 'table']` (the order
  follows SCREEN_LIST, with duplicates and unlisted prefixes such as `splash` dropped).
- A state's prefix is `state.split(':')[0]`.

### Error handling and configuration
- No new configuration, env vars or servers. The sweep uses `baseURL` 4173 from the config.
- A failure in a page-side step (seed, hold) fails the test with Playwright's own error. Only axe and
  play-money failures are reworded (D-3).

## 6. Behaviour specification

### SPEC-01: Launch, Home and Game Config states pass axe in both browsers
- Verifies: AC#1, DoD#7
- Behaviour: Given the 4173 build in Chromium and WebKit, When the sweep reaches `splash:loading`,
  `splash:load-error`, `home:first-use`, `home:resume`, `home:snapshot`, `home:update-notice`,
  `game-config:cash` and `game-config:sit-and-go`, Then `checkState` resolves for each, meaning axe reports no
  serious or critical violation.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::splash while loading and after a load error`,
  `e2e/a11y-sweep.spec.ts::Home on first use and with the update notice`,
  `e2e/a11y-sweep.spec.ts::every screen and dialog of a session`

### SPEC-02: Table states and table dialogs pass axe in both browsers
- Verifies: AC#2, DoD#7
- Behaviour: Given the seeded bust session, When the sweep reaches `table:my-turn`, `table:hint`,
  `table:review-open`, `bust-dialog`, `leave-dialog` and `save-failed-dialog`, Then `checkState` resolves for
  each, in Chromium and WebKit.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::every screen and dialog of a session`

### SPEC-03: Report and error screens pass axe in both browsers
- Verifies: AC#3, DoD#7
- Behaviour: Given the session flow and the migration-failure seed, When the sweep reaches `session-report`,
  `unexpected-error` (h1 `Something went wrong`) and `migration-error` (h1 `Your data could not be updated`),
  Then `checkState` resolves for each, in Chromium and WebKit.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::every screen and dialog of a session`,
  `e2e/a11y-sweep.spec.ts::migration error screen`

### SPEC-04: An unlabelled button fails naming the screen and the rule
- Verifies: AC#4
- Behaviour: Given the fixture page with `<button type="button"></button>`, When `checkState(page,
  'fixture-unlabelled-button', 'real')` runs, Then it rejects with exactly `Accessibility check failed on
  fixture-unlabelled-button:\naxe: 1 serious/critical violation(s)\n- button-name (critical): Buttons must have
  discernible text — button`. With the button labelled `Deal next hand` it resolves.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::a fixture screen with an unlabelled button fails naming the screen and the rule`

### SPEC-05: The sweep is part of `npm run e2e` in both CI projects
- Verifies: AC#5, DoD#10
- Behaviour: Given the repo, When the tooling test reads `package.json`, `playwright.config.ts`,
  `.github/workflows/ci.yml` and `e2e/a11y-sweep.spec.ts`, Then `scripts.e2e` is `playwright test`, the
  sweep is not in `e2e:slow`, the config matches `**/*.spec.ts` under `./e2e` with chromium and webkit
  projects, CI runs `npm run e2e -- --project=${{ matrix.project }} --shard=${{ matrix.shard }}/2` for
  `[chromium, webkit]`, and the sweep has no skip/fixme/only/slow gate. So a SPEC-01..03 failure fails the
  workflow.
- Verification: acceptance `tests/ci/a11y-sweep.acceptance.test.ts::the accessibility sweep runs in every CI e2e job`

### SPEC-06: Every swept state shows only play money
- Verifies: AC#6
- Behaviour: Given each of the 24 states, When `checkState` runs, Then `realMoneyOffers` finds no match in
  `pageTexts()`. Given the fixture with `<button type="button">Deposit</button>`, `checkState(page,
  'fixture-deposit', 'real')` rejects with exactly `Play-money check failed on fixture-deposit: "Deposit"`.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::a fixture screen with a Deposit button fails the play-money check naming the screen`,
  `e2e/a11y-sweep.spec.ts::every screen and dialog of a session`

### SPEC-07: The Table is scanned with the review open and after Close
- Verifies: AC#7
- Behaviour: Given hand 14 played to its result by calling, When complementary `Hand #14 review` is visible,
  Then `table:review-open` is checked. When `Close review` is clicked and the complementary has count 0, Then
  `table:review-closed` is checked. Both resolve.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::every screen and dialog of a session`

### SPEC-08: Every registered screen and dialog is swept
- Verifies: AC#1, AC#2, AC#3
- Behaviour: Given the states checked in the session flow, When the test ends, Then
  `sweptScreenIds(states)` equals `SCREEN_LIST.map((e) => e.id)`: home, game-config, end-session-dialog, table,
  bust-dialog, save-failed-dialog, leave-dialog, settings-dialog, reset-data-dialog, ending, session-report,
  statistics, settings. A screen added to SCREEN_LIST without a sweep state fails here.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::every screen and dialog of a session`

### SPEC-09: Project checks stay green
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#9, DoD#12
- Behaviour: Given the change, When lint, typecheck, unit tests and coverage run, Then all pass with zero
  errors. No `src/` file changes, so engine/bot/advice coverage, import boundaries, golden spots, playtest
  invariants, strategy text and offline behaviour are unchanged. The sweep's pages request only
  `http://localhost:4173` (and `blob:`), and it adds no new screens.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: Documentation
- Verifies: DoD#11
- Behaviour: Given `docs/ui/accessibility.md`, Then it lists the swept states, the server choice (D-1), the two
  failure message formats (D-3) and the steps to add a state when a screen is added to SCREEN_LIST. The Backlog
  doc is published in the docs phase.
- Verification: manual `docs/ui/accessibility.md` reviewed; `backlog doc list --plain` shows the published doc

## 7. Edge cases
- New screen registered but not swept → SPEC-08.
- A state left before axe finishes (splash transitions to Home) → A-6, with the progressbar asserted after the
  check.
- Bots acting during a scan → paused clock plus `axeWithPausedClock`, which runs only where nothing is due (the
  user's turn, dialogs, Home), as the helper requires (`e2e/support/paused-clock.ts:228-229`).
- Ending screen is transient → A-3 hold.
- Empty/duplicate states: N/A (fixed list in the spec).
- Concurrency: each test uses its own browser context and IndexedDB. Test 1(b) uses a new context so the
  unloadable-worker init script doesn't leak.
- Dependency failure (axe throws for a non-violation reason): Playwright fails the test with the error. Not
  reworded.

## 8. Security considerations
- No new dependency, no product code, no network. The test-only init scripts (`installFaults`,
  `installWriteFaults`, `holdSessionsWrite`, the cursor break, the unloadable worker) are added with Playwright
  `addInitScript` and are never imported from `src/`, so the shipped bundle carries no hook.
- Randomness: deals pinned by `stubReplayWords`. No fairness impact.
- N/A: authn/authz, secrets, injection, sensitive logs.

## 9. Non-functional
- Runtime: measured 9.4 s wall time locally for both browsers (A-5). Budget: each sweep test passes within
  Playwright's 30 s default except the session flow (explicit 120 s). Not a speed assertion: no timing is
  asserted.
- No new Table timers. No opt-in speed or scale checks are added.

## 10. Test plan
- Test command: `npm test && npm run e2e`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npx playwright test e2e/a11y-sweep.spec.ts` (both projects) and
  `npx vitest run tests/ci/a11y-sweep.acceptance.test.ts`
- New tests: `e2e/a11y-sweep.spec.ts` → SPEC-01, 02, 03, 04, 06, 07, 08.
  `tests/ci/a11y-sweep.acceptance.test.ts` → SPEC-05.
- Judge end-to-end: run `npx playwright test e2e/a11y-sweep.spec.ts` (all pass in chromium and webkit). Then
  temporarily remove `aria-label="Close review"` from `src/ui/table/ReviewPanel.tsx:50` (or empty a button
  label), rerun, and see the failure name `table:review-open` and `button-name`. Revert.
- Locked-test sweep: the change touches no locked file. Checked against the union of `locked_tests` in
  `doit/*/state.json` (498 files): `e2e/play-money.spec.ts` and `tests/ui/screen-list.acceptance.test.ts`
  (SCREEN_LIST values unchanged, only its comment), `tests/ci/ci-jobs.acceptance.test.ts`,
  `tests/ci/ci-shards.acceptance.test.ts`, `tests/ci/workflow.test.ts` (ci.yml, package.json and
  playwright.config.ts unchanged), `e2e/axe-helper.spec.ts` (axe.ts unchanged) and
  `e2e/paused-clock-helper.spec.ts` (paused-clock.ts unchanged). Nothing breaks, so there are no `ask` items.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-13.11/qa.md`.
