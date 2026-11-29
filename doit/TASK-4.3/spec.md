# Spec: TASK-4.3 — Keep the action log collapsed or expanded as I left it

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-4.3 · Parent/epic: TASK-4 · Requirements: REQ-023 (.4), REQ-057 (.2, .4) · Dream: limit-holdem-trainer

## 1. Summary
The Action log panel (TASK-4.1) gets a native toggle button next to its "Action log" heading. When the log is
collapsed, its entries are hidden and the button offers Expand. When it is expanded again, the current hand's
entries show in order. The chosen state is one boolean, stored in IndexedDB. The app reads it once at launch and
writes it on every toggle, so it holds across hands, sessions and app launches.

## 2. Scope
- In scope:
  - `src/storage/action-log-preference.ts` (new): the record key, `parseActionLogPreference`, and the
    reader/writer interfaces.
  - `src/storage/hand-store.ts`: `readActionLogCollapsed` / `writeActionLogCollapsed` on the existing `meta`
    store. No new object store and no `DB_VERSION` change (D-1).
  - `src/ui/table/ActionLog.tsx`: the toggle button. Entries are not rendered while collapsed.
  - Prop plumbing `App` → `TableScreen` → `Table` → `TableView` → `ActionLog`. The state lives in `App` (D-2).
  - CSS for the heading row and the button (at least 44 x 44).
  - The `tests/ui/table-copy.ts` entry, the edits to locked tests listed in §3, new tests, and a row in
    `docs/storage/persistent-storage.md` (the doc for the `meta` store).
- Not doing:
  - No Settings screen control for this preference, and no Reset all data (TASK-12.4 clears `meta`, see its AC#9).
  - No schema version field on the record (that is TASK-13.6, which lists "UI preferences" among the stores it
    versions).
  - The column is not resized: a collapsed log keeps the 400 px right column, and the table keeps its 832 px
    width (A-1).
  - No change to the Hand Review panel. While a review is open the log is not rendered, as today. The preference
    is kept and applies again when the log returns.
  - No collapse animation and no layout work below 1280 px.
  - No change to the formatter (`src/table/action-log.ts`).
- Scope budget: files=17, lines=650

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | A collapsed log is the same 400 px column box, holding only the heading row (h2 + button). The table column does not grow. | yes | `.table-main` is `flex: 0 1 832px` and the log is `flex: 0 0 400px` (`src/ui/styles.css:1196-1199, 1266-1268`). Locked `e2e/action-log.spec.ts:70-71` pins both widths. TASK-3.16 D-2 keeps the table one width. | Let the table grow when the log collapses (layout rework, out of scope) |
| A-2 | The default, with no record or an invalid one, is expanded. An invalid record is ignored silently and is overwritten by the next toggle. | yes | TASK-4.1 shows the log expanded, and every existing test assumes that. The meta-record precedent is `parsePersistentStorage` → null with no log (`src/storage/persistent-storage.ts:14-19`). Locked `e2e/grade-failure.spec.ts:87` and `e2e/hand-records.spec.ts:303` expect zero console errors. | Default collapsed; log invalid records |
| A-3 | No record is written until the user first toggles. | yes | Locked `e2e/last-config.spec.ts:213-215` expects every `meta` value after a launch and a Cancel to have only the key `granted`. | Write the default at launch |
| A-4 | A failed read logs `console.error('Action log preference could not be read', error)` and the log stays expanded. A failed write logs `console.error('Action log preference could not be saved', error)`, and the new state stays on screen for this run. There is no user-facing message. | yes | This is a cosmetic preference. Settings and last configuration log the same way (`src/ui/App.tsx:127, 147`). | An on-screen error like TASK-12.11 |
| A-5 | If the launch read settles after the user has already toggled, the user's choice wins and the stored value is ignored. | yes | Same rule as last configuration (`src/ui/App.tsx:143`). | The stored value always wins |
| A-6 | The button stays enabled in every table state, including `leaving` and while it is a bot's turn. | yes | It changes only the log's display, never the hand. | Disable it while leaving |
| A-7 | Collapsed means the `<ol>` is not rendered at all, so there are no hidden list items in the DOM. When the log expands, the list scrolls to the newest entry and re-checks overflow, as on every change today. | yes | This is the simplest way to make the entries hidden for both sight and assistive tech. `ActionLog`'s layout effect already handles a fresh list (`src/ui/table/ActionLog.tsx:20-25`). | `hidden` attribute on the `<ol>` |

## 3. Current system
- Panel: `ActionLog({ entries })` renders `<section class="action-log" aria-labelledby="action-log-heading">`
  with `<h2 id="action-log-heading">Action log</h2>` and `<ol class="action-log-entries">`. It has a layout
  effect that scrolls to the bottom and sets `tabindex="0"` only when the list overflows
  (`src/ui/table/ActionLog.tsx:5-43`). `TableView` renders it when `showReview` is false
  (`src/ui/table/Table.tsx:374, 513-522`). `Table` passes `TableView` props (`:681-702`), and `TableScreen`
  passes `Table` props (`src/ui/table/TableScreen.tsx:7-33`). `App` renders `TableScreen` (`src/ui/App.tsx:478-485`).
- Local stores: one IndexedDB database `tlh-trainer` v5 (`src/storage/hand-store.ts:34-49`). `meta` is the
  app-metadata store with out-of-line keys. It holds `'persistentStorage'` → `{ granted }` and `'lastConfig'`,
  and each has a read and a write method with strict durability (`:394-422`). `settings` holds one strict
  5-field record. `parseSettings` rejects any record missing a field (`src/table/settings.ts:47-66`), so adding a
  field would make every existing stored record invalid.
- Why not a new object store: that needs `DB_VERSION` 6. Locked e2e helpers and specs open `tlh-trainer` at an
  explicit version 5, and would fail with VersionError against a v6 database (`e2e/support/hand-records.ts:10, 47,
  86, 125`, `e2e/last-config.spec.ts:77, 94`, `e2e/home-snapshot.spec.ts:138`, `e2e/opponent-styles.spec.ts:143`,
  `e2e/speed-choice.spec.ts:67`). Locked `tests/storage/upgrade-blocked.test.ts:69` (TASK-12.12) pins v5.
- Launch reads: `App` reads settings and last configuration in mount effects with a `cancelled` flag
  (`src/ui/App.tsx:115-154`). The read of the new preference follows the same pattern.
- Tests: Vitest (`npm test`). UI tests use `renderToString` with no DOM library (`tests/ui/action-log.acceptance.test.tsx:1-22`).
  Store tests use `fake-indexeddb` (`tests/storage/latest-report-store.test.ts`). Playwright runs Chromium and
  WebKit at 1280x720 (`playwright.config.ts:3-15`). `buttonTabKey` handles WebKit's Tab key
  (`e2e/support/keyboard.ts:21`).
- Copy list: `tests/ui/table-copy.ts:9-104`. Its rule (`:3-4`) is that new Table copy adds an entry and, if it
  shows by default, adds the id to `BASE` (`:175-196`). This file is unlocked.
- Locked tests that need edits (file → `locked_tests` owner → exact edit). Approved in `qa.md` (cross-story
  locked-test edits). The orchestrator unlocks each file under every owner before the build and notes it on the
  owner tasks; the builder does not unlock anything:
  - `tests/ui/table.acceptance.test.tsx:31-40` → TASK-3.1, TASK-3.15. Change the count from 6 to 7 ("Leave
    table, the 5 bot seats' stats buttons and the action log toggle"). Add a
    `.replace(/<button type="button" class="action-log-toggle" aria-expanded="true">Collapse<\/button>/, '')` to
    the no-other-control check.
  - `tests/ui/table-home.acceptance.test.tsx:44-45` → TASK-2.14. Change the count from 6 to 7, with the same
    comment. The Home-is-one-extra-button diff at `:33-35` needs no edit.
  - `e2e/table.spec.ts:28-29` → TASK-3.1. Add `|Collapse|Expand` to `BUTTON_NAME`.
  - `tests/ui/action-log.acceptance.test.tsx:56` → TASK-4.1. Replace `expect(section).not.toMatch(/<button[\s>]/)`
    with an expect that the section has exactly one `<button`, the toggle. The `:43, 76-77` assertions
    (`<h2 id="action-log-heading">Action log</h2>`, `<ol class="action-log-entries"></ol>`) must stay true, so the
    h2 and the `<ol>` keep their exact markup (no `id`/`aria-controls` on the list, D-3).
- Locked tests that need no edit and must stay green: `e2e/table-controls.spec.ts` (TASK-3.17; its tab walk uses
  `toContain`), `e2e/action-log.spec.ts` (TASK-4.1; fresh contexts → expanded),
  `tests/ui/english-copy.acceptance.test.tsx` (TASK-3.19; passes once the copy entry is added),
  `e2e/last-config.spec.ts` (A-3).
- Existing code to reuse:
  - `src/storage/persistent-storage.ts` → the module shape: a parse function returning null on bad input,
    plus Reader/Writer interfaces.
  - `src/storage/hand-store.ts:394-407` → the `meta` get/put pattern (`readOnly`, `completed`, strict durability).
  - `src/ui/App.tsx:136-154` → the launch-read effect pattern with a user-choice-wins guard.
  - `e2e/support/hand-records.ts` → `readStore('meta')`, `seedStoredSessions`, `playToResult`, `header`.
  - `e2e/support/paused-clock.ts`, `e2e/support/axe.ts`, `e2e/support/keyboard.ts`, `e2e/support/table-locators.ts`
    (`box`, `checkOrCall`, `nextTurnPaused`).
  - `tests/support/table-scenarios.ts` → `FLOP_BET`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Persisted format: `meta` store, key `'actionLog'`, value `{ collapsed: boolean }`. | (b) a Settings field `actionLogCollapsed`; (c) a new `preferences` store at DB v6; (d) localStorage | Approved by Q-1 (auto-accepted). (a) needs no schema change. TASK-12.4 AC#9 clears `meta`, and TASK-13.6 can version `meta` records. (b) makes every stored settings record invalid until a migration exists (`src/table/settings.ts:47-66`), and it shows up in the Settings record that TASK-12.4 AC#6 resets. (c) breaks the locked v5 opens (§3). (d) is outside IndexedDB, but TASK-12.4 AC#4 checks IndexedDB. | yes | Q-1 |
| D-2 | `App` holds `logCollapsed` state (initially `false`), reads it once at launch and passes it down with `onLogCollapsedChange`. The toggle updates the state at once and writes fire-and-forget. | Read inside `Table` at each mount | A per-table read would flash the expanded log at each new session (AC#3). The App state survives hands and sessions by construction (AC#2, AC#3). | no | n/a |
| D-3 | The button has `type="button"`, `class="action-log-toggle"` and `aria-expanded` (true when expanded). It has no `aria-controls`. It sits after the h2 in a `div.action-log-head` row. Its visible text is the whole accessible name. | `aria-controls` on the `<ol>`; the button inside the h2 | `aria-controls` needs an `id` on the `<ol>`, and locked `tests/ui/action-log.acceptance.test.tsx:77` pins `<ol class="action-log-entries"></ol>`. A button inside the h2 breaks the `:43` exact h2 markup. `aria-expanded` is enough for the disclosure pattern. | no | n/a |
| D-4 | Button text: "Collapse" when expanded, "Expand" when collapsed. | "Hide log" / "Show log" (like "Hint" / "Hide hint"); "Collapse action log" / "Expand action log" | Approved by Q-2 (auto-accepted). AC#1 says "the control offers Expand". The heading already says "Action log", so a short label is clear in context. | yes | Q-2 |

## 5. Design

### Files to create / modify
- `src/storage/action-log-preference.ts` — new: `ACTION_LOG_KEY`, `parseActionLogPreference`, Reader/Writer interfaces
- `src/storage/hand-store.ts` — `readActionLogCollapsed` / `writeActionLogCollapsed` on `meta`; `AppStore` type
- `src/ui/table/ActionLog.tsx` — heading row, toggle button, collapsed rendering
- `src/ui/table/Table.tsx` — `logCollapsed` / `onLogCollapsedChange` on `TableViewProps` and `TableProps`
- `src/ui/table/TableScreen.tsx` — pass the two props through
- `src/ui/App.tsx` — launch read, state, write on toggle
- `src/ui/styles.css` — `.action-log-head`, `.action-log-toggle` (44 x 44 minimum, focus-visible outline)
- `docs/storage/persistent-storage.md` — add `'actionLog'` to the "Other keys" row
- `tests/ui/table-copy.ts` — `'log-toggle': ['Collapse', 'Expand']`; add `'log-toggle'` to `BASE`
- `tests/ui/action-log-toggle.acceptance.test.tsx` — new SSR acceptance test (SPEC-01, SPEC-02)
- `tests/storage/action-log-preference.test.ts` — new unit tests for the parse function and the store round-trip (SPEC-06, SPEC-07)
- `e2e/action-log-toggle.spec.ts` — new Playwright spec (SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-08)
- `tests/ui/table.acceptance.test.tsx` — locked edit (§3)
- `tests/ui/table-home.acceptance.test.tsx` — locked edit (§3)
- `tests/ui/action-log.acceptance.test.tsx` — locked edit (§3)
- `e2e/table.spec.ts` — locked edit (§3)

### Components, interfaces and data
- `src/storage/action-log-preference.ts`:
  ```ts
  /** The META_STORE key of the action-log preference record, { collapsed: boolean } (TASK-4.3 D-1). */
  export const ACTION_LOG_KEY = 'actionLog';
  export interface ActionLogPreferenceReader {
    /** true/false = stored collapsed flag; null = no valid record (A-2). Rejects only on a DB error. */
    readActionLogCollapsed(): Promise<boolean | null>;
  }
  export interface ActionLogPreferenceWriter {
    /** Puts { collapsed } under ACTION_LOG_KEY in META_STORE (strict durability). */
    writeActionLogCollapsed(collapsed: boolean): Promise<void>;
  }
  /** The record → its collapsed flag, or null unless `value` is a non-array object with a boolean `collapsed`. */
  export function parseActionLogPreference(value: unknown): boolean | null;
  ```
- `hand-store.ts`: `AppStore` gains both interfaces. Both methods use `META_STORE` exactly as
  `readPersistentStorage` / `writePersistentStorage` do (`:394-407`). Re-export `ACTION_LOG_KEY` like
  `LAST_CONFIG_KEY` (`:49`).
- `ActionLog` props: `{ entries; collapsed?: boolean (default false); onCollapsedChange?: (collapsed: boolean) => void }`.
  Exact markup (expanded):
  `<section class="action-log" aria-labelledby="action-log-heading"><div class="action-log-head"><h2 id="action-log-heading">Action log</h2><button type="button" class="action-log-toggle" aria-expanded="true">Collapse</button></div><ol class="action-log-entries">…</ol></section>`.
  Collapsed: the same, but the button is `aria-expanded="false"` with text `Expand`, and there is no `<ol>`. A
  click calls `onCollapsedChange?.(!collapsed)`. The scroll/overflow layout effect depends on `[texts, collapsed]`
  and returns early when the list is not mounted.
- `TableViewProps` / `TableProps` / `TableScreen` props: `logCollapsed?: boolean` (default `false`) and
  `onLogCollapsedChange?: (collapsed: boolean) => void`, passed straight down.
- `App`: `const [logCollapsed, setLogCollapsed] = useState(false)` and a `logTouched` ref.
  - The launch effect calls `sharedHandStore().readActionLogCollapsed()`. On resolve, it sets the state if the
    value is non-null and `logTouched` is false. On reject, it logs (A-4).
  - `changeLogCollapsed(next)` sets `logTouched = true`, calls `setLogCollapsed(next)` and
    `void sharedHandStore().writeActionLogCollapsed(next).catch(log)`.
  - Both values are passed to `TableScreen`.

### Rules and algorithms
- `parseActionLogPreference({ collapsed: true })` → `true`; `({ collapsed: false, extra: 1 })` → `false`;
  `(undefined)`, `(null)`, `([])`, `({})`, `({ collapsed: 'yes' })` → `null`.
- Ordering: writes go to the same store on one connection, and IndexedDB runs them in creation order, so after
  quick toggles the stored value is the last state on screen.

### Error handling and configuration
- A-2 / A-4: an invalid record means expanded, with no log. A read rejection logs
  `Action log preference could not be read`. A write rejection logs `Action log preference could not be saved`.
  Nothing is shown to the user.

## 6. Behaviour specification

### SPEC-01: Collapse hides the entries; Expand shows them again in order
- Verifies: AC#1, DoD#1
- Behaviour: Given `TableView` for `FLOP_BET` with `logCollapsed` false, Then the log section holds exactly one
  button, `<button type="button" class="action-log-toggle" aria-expanded="true">Collapse</button>`, after the h2,
  and the 10 FLOP_BET entries in order. Given `logCollapsed` true, Then the section holds the same h2, the button
  reads `Expand` with `aria-expanded="false"`, and there is no `<ol>` and no `<li>`. In the browser
  (`flop-bet` scene): When Collapse is clicked, Then the log has 0 list items and the button is named
  "Expand". When Expand is clicked, Then the entries again equal the TASK-4.1 FLOP_BET_LOG list in order, and
  the button is named "Collapse".
- Verification: acceptance `tests/ui/action-log-toggle.acceptance.test.tsx::collapsed and expanded log markup` and acceptance `e2e/action-log-toggle.spec.ts::collapse hides the entries and expand shows them in order`

### SPEC-02: A seated table has seven buttons; the review still replaces the log
- Verifies: AC#1
- Behaviour: Given `renderToString(<Table />)`, Then the page has 7 `<button`: Leave table, 5 stats buttons and
  the log toggle. Given an open review (`review = { entries: [], open: true }`), Then there is no action log
  section and no `action-log-toggle` button, whatever `logCollapsed` is.
- Verification: acceptance `tests/ui/action-log-toggle.acceptance.test.tsx::the toggle is the one new table button and an open review hides it`

### SPEC-03: The state is kept into the next hand (hand 20 → 21)
- Verifies: AC#2, DoD#1, DoD#7
- Behaviour: Given a paused session seeded with `handsPlayed` 19, resumed from Home (header "Hand #20"), When the
  user clicks Collapse during hand 20, plays to the result, closes the review if it is open and clicks Deal next
  hand, Then the header ends "Hand #21", the log button is named "Expand" and the log has 0 list items.
- Verification: acceptance `e2e/action-log-toggle.spec.ts::collapsed during hand 20 stays collapsed in hand 21`

### SPEC-04: The state is kept into a new session and across relaunches
- Verifies: AC#3, AC#4, DoD#1, DoD#7
- Behaviour: Given a fresh app and a started game, When the user clicks Collapse, Then `meta` holds
  `{ collapsed: true }`. When the user then leaves the table (ending the session), returns Home and starts a new
  game, Then the new table's log shows "Expand" and no entries (AC#3). When the page is reloaded and a new game
  is started, Then the log is still collapsed. When the user clicks Expand, Then `meta` holds
  `{ collapsed: false }`. When the page is reloaded (relaunch) and a table is opened, Then the log shows
  "Collapse" and its entries (AC#4).
- Verification: acceptance `e2e/action-log-toggle.spec.ts::collapsed carries into a new session and expanded survives a relaunch`

### SPEC-05: Keyboard operation, native button, 44 x 44, axe clean, no outside requests
- Verifies: AC#5, DoD#7, DoD#8
- Behaviour: Given the live Table at 1280 x 720, When focus starts at the h1 and the `buttonTabKey` key is
  pressed repeatedly, Then focus reaches the log toggle. The toggle is a `BUTTON` with tabindex ≤ 0, and its
  bounding box is at least 44 x 44. When Enter is pressed, Then the log collapses ("Expand", 0 items). When Space
  is pressed, Then it expands ("Collapse", entries shown), and focus stays on the toggle in both cases. Axe
  reports no serious or critical violations, both expanded and collapsed. Every request is to
  `http://localhost:4173`. This runs in Chromium and WebKit.
- Verification: acceptance `e2e/action-log-toggle.spec.ts::the toggle is a 44 px native button operated with Tab, Enter and Space`

### SPEC-06: Record parsing
- Verifies: AC#3, AC#4
- Behaviour: Given the inputs in §5 Rules, When `parseActionLogPreference` runs, Then it returns exactly the
  listed outputs.
- Verification: unit `tests/storage/action-log-preference.test.ts::parseActionLogPreference accepts only a boolean collapsed`

### SPEC-07: Store round-trip, no record by default, invalid record reads as null
- Verifies: AC#3, AC#4, DoD#2, DoD#4
- Behaviour: Given a fresh `fake-indexeddb` factory and `openHandStore(factory)`, Then `readActionLogCollapsed()`
  resolves `null`. After `writeActionLogCollapsed(true)`, a new `openHandStore(factory)` reads `true`, and raw
  `meta.get('actionLog')` equals `{ collapsed: true }`. After `writeActionLogCollapsed(false)`, it reads `false`.
  When raw `meta.put({ collapsed: 1 }, 'actionLog')` is written, Then it reads `null`. `persistentStorage` and
  `lastConfig` records are untouched.
- Verification: unit `tests/storage/action-log-preference.test.ts::the meta store keeps the collapsed flag across store instances`

### SPEC-08: An invalid stored record shows the log expanded with no console error
- Verifies: AC#4
- Behaviour: Given `meta['actionLog'] = { collapsed: 'yes' }` seeded before launch, When a new game is started,
  Then the log shows "Collapse" and its entries, and no console error is logged. When Collapse is clicked, Then
  `meta` holds `{ collapsed: true }`.
- Verification: acceptance `e2e/action-log-toggle.spec.ts::an invalid stored preference shows the log expanded`

### SPEC-09: Project checks
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (with coverage thresholds) pass. The golden-spot
  suite is part of `npm test`. No engine, bots, advice or stats file changes (DoD#5 and DoD#6 are n/a, so no
  playtest is needed). DoD#9 is n/a (no strategy content). DoD#12 is n/a (no service worker yet:
  `src/` has no `serviceWorker`). CI is green on the branch. The story doc is published to Backlog.
- Verification: command `npm run lint && npm run typecheck && npm test`

## 7. Edge cases
- No record / invalid record → expanded (SPEC-07, SPEC-08).
- Read or write DB failure → logged, expanded or kept on screen (A-4). Not separately e2e-tested: the
  failure paths are two `console.error` branches, and a reliable IDB failure injection would cost more than it
  is worth.
- Quick repeated toggles → last write wins (§5 Rules). Covered by SPEC-07's sequential writes.
- Read settles after a toggle → the user's choice wins (A-5).
- Review open → no log and no toggle; the preference is kept (SPEC-02).
- Empty log (seated, between hands) → the toggle still works. A collapsed seated table has no `<ol>`; an
  expanded one shows `<ol class="action-log-entries"></ol>` (SPEC-01 / locked TASK-4.1 test).
- Overflowing list (10 seats) collapsed then expanded → it scrolls to the newest entry again (A-7). The locked
  `e2e/action-log.spec.ts` (b) covers the expanded case.
- Two tabs: n/a. The app treats one tab as the session; the last write wins.

## 8. Security considerations
- Trust boundary: the stored `meta` value is untrusted and is validated by `parseActionLogPreference` (boolean
  only). No injection surface: the value is never rendered as text.
- No new dependency, no network, no secrets, no randomness.

## 9. Non-functional
- The toggle is at least 44 x 44 CSS px at 1280 x 720 (SPEC-05). Button text and its focus outline meet WCAG AA
  contrast against `#1a1d22` (axe, SPEC-05).
- The table layout at 1280 x 720 does not scroll the page (locked `e2e/action-log.spec.ts` (a)/(b) stay green).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then start a cash game, click Collapse on the Action log, finish the hand and deal
  the next one (still collapsed), leave and start a new game (still collapsed), reload the page and start a game
  (still collapsed), click Expand and reload (expanded).
- New tests:
  - `tests/ui/action-log-toggle.acceptance.test.tsx` → SPEC-01, SPEC-02
  - `tests/storage/action-log-preference.test.ts` → SPEC-06, SPEC-07
  - `e2e/action-log-toggle.spec.ts` → SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-08
- The Judge runs, as a user would: `npx playwright test e2e/action-log-toggle.spec.ts e2e/action-log.spec.ts
  e2e/table.spec.ts e2e/table-controls.spec.ts e2e/last-config.spec.ts`, in both browsers. Then the Run command
  walk-through.

## 11. Open questions
- None. Q-1 (D-1) and Q-2 (D-4) are answered in `qa.md`.

## 12. Clarifications log
See `doit/TASK-4.3/qa.md`.
