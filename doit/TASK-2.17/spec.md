# Spec: TASK-2.17 — See a first-use message on Home before any session has ended

Status: READY (approved 2026-11-30, autopilot)
Task: TASK-2.17 · Parent/epic: TASK-2 (Launch and set up a session) · Requirements: REQ-003 (REQ-003.3) · Dream: limit-holdem-trainer

## 1. Summary
While no session has ended (the `reports` store holds no session report), Home shows the text
"No sessions yet — start a new game to begin training." where the "Last session" panel would be, and no
snapshot. A paused session alone does not remove it. Once the first session ends (Leave table after at least one
completed hand), Home shows the TASK-2.16 snapshot instead and the message is gone. This closes REQ-003.3, the
part TASK-2.16 left out (`docs/ui/home-snapshot.md:52`).

## 2. Scope
- In scope:
  - `src/table/home-snapshot.ts`: `isFirstUse(latest)` (headless; true only when the read found no stored report
    value at all).
  - `src/ui/home/HomeScreen.tsx`: new optional `firstUse?: boolean` prop; when true and no snapshot is given, a
    `<p className="home-first-use">` with the exact text after the Main menu inside `.home-body`.
  - `src/ui/App.tsx`: the existing Home latest-report read (`src/ui/App.tsx:208-236`) also records whether it is
    first use; passes `firstUse` to Home.
  - `src/ui/styles.css`: `.home-first-use` (per D-2 / Q-1).
  - `docs/ui/home-snapshot.md`: replace the "Not yet" first-use bullet (`:52`) with a "First use" section.
  - New tests: unit (`isFirstUse`), render acceptance (HomeScreen), Playwright (fresh install, paused session,
    first session ended, unreadable reports, layout at 1280×720 with default and wide fonts).
- Not doing:
  - Any change to the snapshot panel, its values, `findLatestReport`, `homeSnapshot`, `latestReport()` or the
    reports store / `DB_VERSION`.
  - Reset all data (TASK-12.4, REQ-051.3) — it will rely on this state but is not built here.
  - Any onboarding, tour, help link or button inside the message (dream qa-log: "first-use message on Home only").
  - Any change to existing locked tests (none needs one, see §3 "Locked tests checked").
  - Engine, bots, advice and stats code are not touched.
- Scope budget: files=8, lines=450

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The message shows only when the Home read succeeded and found no stored report value at all (`report === null && rejected.length === 0`). While the read is pending, after a failed read, or when every stored report is unreadable, Home shows neither the message nor a panel (today's TASK-2.16 behaviour). | yes | "No sessions yet" would be false when reports exist but cannot be read; no flash of the message before a snapshot loads. Keeps TASK-2.16 A-7 and `e2e/home-snapshot.spec.ts:308-332` behaviour. | Show the message whenever no valid report is found |
| A-2 | A session ended with 0 completed hands counts as "no session ended": it stores no report (`src/storage/hand-store.ts:211-213` deletes it), so the message stays. | yes | The story defines "no session has ended" as "no stored report". | n/a |
| A-3 | The message is static text: a plain `<p>`, not a live region, heading, link or button; it is not focusable and is not in the Tab order. | yes | It is not an announcement; Tab order and the one-button render pins stay as they are (`tests/ui/home.acceptance.test.tsx:26`, `e2e/home-first-load.spec.ts`). | `role="status"`; a heading |
| A-4 | If both a snapshot and `firstUse` are given to `HomeScreen`, the snapshot wins and no message is shown. | yes | AC#3 ("message gone, snapshot shown"); App never passes both, this only fixes the component contract. | Show both |

## 3. Current system
- Home: `src/ui/home/HomeScreen.tsx:54-104`. `<main className="screen">` → header → `<div className="home-body">`
  (`:71`) → `Main menu` `<nav>` (`:72-99`) → `LastSession` panel only when `lastSession != null` (`:100`).
  `lastSession` is `undefined` while loading and `null` when no report was read (`:16-17`).
- App: `src/ui/App.tsx:208-236`. Each Home screen object triggers `tableWritesSettled()` →
  `sharedHandStore().latestReport()`; the result `{ report, rejected }` is stored with the Home it was read for
  (`lastRead`), rejected values are logged, a failed read logs `Last session could not be read` and stores
  `report: null`. `lastReport` is `undefined` until the read for the current Home lands (`:236`). Home is rendered
  at `:456-478` with `lastSession={lastReport && homeSnapshot(lastReport)}`.
- `findLatestReport(values)` (`src/table/home-snapshot.ts:46-60`) returns `{ report: null, rejected: [] }` for an
  empty store, `{ report: null, rejected: [...] }` when every value is invalid. `latestReport()` is
  `src/storage/hand-store.ts:544`.
- Zero-hand sessions: `ended()` deletes the session and writes no report (`src/storage/hand-store.ts:211-213`).
- CSS: `.home-body` flex-wrap row, gap 24 px (`src/ui/styles.css:55-60`); `.home-menu` and `.home-snapshot`
  `flex: 1 1 340px; max-width: 508px` (`:62-80`); panel card colours #1A1D22 / #343A43, radius 10 px, padding
  24 px; muted text #A7AEB8 (`:88-92`). `.screen` max-width 1040 px, padding 24 px 8 px (`:22-30`).
- Text: fixed by REQ-003.3 (`dreams/limit-holdem-trainer/requirements.md:85`), confirmed by the user (Q-43):
  `No sessions yet — start a new game to begin training.` (em dash U+2014, final full stop).
- Storyboard: `dreams/limit-holdem-trainer/storyboards/Home.dc.html:47-60` shows only the panel state; there is
  no first-use storyboard, hence Q-1.
- Tests: vitest (`npm test`, coverage; `src/table/**` ≥ 90 % lines); render tests via `renderToString`
  (`tests/ui/home-snapshot.acceptance.test.tsx:63-82` has the `text`/`render`/`nav` helpers). Playwright in
  Chromium and WebKit; `e2e/home-snapshot.spec.ts` has `openHome`, `openPausedClock`, `playHandAndLeave`,
  `panel`, `seedAndReload`, `clearReports` and the paused-session seed (`:226-236`); spec files do not export, so
  copy what is needed. Wide-font stand-in: `['wide', '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }']`
  (`e2e/default-speed.spec.ts:16-19`). Axe: `expectNoSeriousAxeViolations` (`e2e/support/axe.ts`).
- Existing code to reuse:
  - `src/table/home-snapshot.ts` → `LatestReport` type for `isFirstUse`.
  - `src/ui/App.tsx:208-236` → extend the existing read; do not add a second read.
  - `src/ui/styles.css:70-80` → the panel card values for `.home-first-use`.
  - `e2e/home-snapshot.spec.ts` → copy `openHome`, `openPausedClock`, `playHandAndLeave`, `panelView`, the paused
    `sessionRecord` seed; `e2e/support/hand-records.ts` → `seedStoredReports`, `seedStoredSessions`, `playToResult`.
  - `e2e/default-speed.spec.ts:16-19` → the `FONTS` list (copy).
- Locked tests checked (each still passes as written with this design; none is edited):
  - `tests/ui/home-snapshot.acceptance.test.tsx` (owner TASK-2.16) `:119-124`, `:137-142`: `lastSession={null}`
    must render byte-identical to no prop. Met because the message is driven by the separate `firstUse` prop
    (D-1), never by `lastSession === null`.
  - `e2e/home-snapshot.spec.ts` (owner TASK-2.16) `:279` fresh browser → no `Last session` region (still true);
    `:323-327` all reports invalid → no region and no text "Last session" (true; A-1 shows no message either,
    and the message does not contain "last session"); `:201-210` Tab order New game, Statistics, Settings, Open
    session report (message not focusable, A-3).
  - `tests/ui/home.acceptance.test.tsx` (owner TASK-2.1) `:26` exactly one `<button` without extra props — the
    message is not rendered without `firstUse` and is not a button. `e2e/home.spec.ts` (TASK-2.1) `:73` three
    menu buttons — unchanged.
  - `tests/ui/home-resume.acceptance.test.tsx` (TASK-2.6), `tests/ui/home-statistics.acceptance.test.tsx`
    (TASK-11.1), `tests/ui/home-settings.acceptance.test.tsx` (TASK-12.1): inspect the nav only — unchanged.
  - `tests/ui/home-snapshot-finish.acceptance.test.tsx`, `e2e/home-snapshot-finish.spec.ts` (TASK-5.9): panel only.
  - `e2e/home-first-load.spec.ts` (TASK-2.18): focus stays on body — the message takes no focus.
  - `e2e/smoke.spec.ts` (TASK-1.1): axe and same-origin on a fresh start page — the message shows there, so its
    colours must pass axe contrast (#A7AEB8 on #1A1D22 is about 7.6:1).
  - `e2e/resume.spec.ts` (TASK-2.6), `e2e/home-control.spec.ts` (TASK-2.14), `e2e/splash.spec.ts`,
    `tests/ui/splash.acceptance.test.tsx` (TASK-2.12): no Home text or element-count pins affected.
  - No visual baseline covers Home (`e2e/*.visual.spec.ts` cover cards and the table only).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `HomeScreen` gets a separate optional `firstUse?: boolean`; App computes it with `isFirstUse(latest)` from the same read. `lastSession === null` keeps meaning "no panel" only. | Render the message when `lastSession === null` | The alternative breaks the locked TASK-2.16 render test (`tests/ui/home-snapshot.acceptance.test.tsx:119-124,137-142`) and cannot tell "empty store" from "failed read" (A-1). | no | n/a |
| D-2 | Placement and look of the message (Q-1 = a): in the panel's place to the right of the Main menu, as a card styled like the "Last session" panel (#1A1D22 background, 1 px #343A43 border, radius 10 px, padding 24 px, `flex: 1 1 340px`, max-width 508 px) holding only the text, 15 px, #A7AEB8, no heading. | (b) plain text; (c) under the heading | (a) keeps Home's two-column shape from the storyboard and the snapshot replaces the card in place when the first session ends. | yes | user (Q-1) |
| D-3 | `isFirstUse` lives in headless `src/table/home-snapshot.ts` and is unit-tested; App only wires it. | Inline the check in App | Testable under the 90 % `src/table` coverage rule; App has no unit tests. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/home-snapshot.ts` — add `isFirstUse(latest: LatestReport): boolean`.
- `src/ui/home/HomeScreen.tsx` — `firstUse?: boolean` prop and the message paragraph.
- `src/ui/App.tsx` — `lastRead` also stores `firstUse`; pass `firstUse` to Home.
- `src/ui/styles.css` — `.home-first-use` (D-2).
- `docs/ui/home-snapshot.md` — "First use" section; remove the TASK-2.17 "Not yet" bullet.
- `tests/table/home-first-use.test.ts` — new (unit: SPEC-05).
- `tests/ui/home-first-use.acceptance.test.tsx` — new (render: SPEC-01, SPEC-06).
- `e2e/home-first-use.spec.ts` — new (browser: SPEC-02, SPEC-03, SPEC-04, SPEC-07, SPEC-08).

### Components, interfaces and data
- `src/table/home-snapshot.ts` (no new imports):
  ```ts
  /** True only when the reports store held no value at all (TASK-2.17 A-1). */
  export function isFirstUse(latest: LatestReport): boolean; // latest.report === null && latest.rejected.length === 0
  ```
- `HomeScreen` new prop, documented like the others:
  `/** True when no session has ended yet: shows the first-use message instead of a snapshot (TASK-2.17). */`
  `readonly firstUse?: boolean;`
  Markup in `.home-body`, after the `</nav>` and in place of the panel:
  `{lastSession != null ? <LastSession … /> : firstUse === true && <p className="home-first-use">No sessions yet — start a new game to begin training.</p>}`
  The text is one exported constant `FIRST_USE_MESSAGE` in `HomeScreen.tsx` (tests import it and also compare
  against the literal string).
- `App`: `lastRead` becomes `{ home: Screen; report: SessionReport | null; firstUse: boolean }`. Success:
  `firstUse: isFirstUse(latest)`; failure: `firstUse: false`. Derived
  `const firstUse = lastRead !== null && lastRead.home === screen && lastRead.firstUse;` passed as
  `firstUse={firstUse}`. No other App behaviour changes.
- CSS (`styles.css`, after `.home-snapshot` rules), per D-2 (Approved by Q-1):
  `.home-first-use { flex: 1 1 340px; max-width: 508px; box-sizing: border-box; margin: 0; padding: 24px;
  background: #1a1d22; border: 1px solid #343a43; border-radius: 10px; color: #a7aeb8; font-size: 15px; }`.

### Rules and algorithms
- Home show → read: pending → `firstUse` false, `lastSession` undefined → neither shown.
- Read ok, store empty → `{ report: null, rejected: [] }` → message shown, no panel.
- Read ok, valid report(s) → panel shown, no message.
- Read ok, only invalid values → `{ report: null, rejected: [n ≥ 1] }` → neither (A-1); errors logged as today.
- Read failed → neither (A-1); `Last session could not be read` logged as today.
- Paused session in `sessions`, nothing in `reports` → message shown together with `Resume session`.

### Error handling and configuration
- No new errors, logs, configuration or persisted data.

## 6. Behaviour specification

### SPEC-01: Rendered Home shows the first-use message only when asked and no snapshot is given
- Verifies: AC#1, AC#2, AC#3, DoD#1
- Behaviour: Given `HomeScreen` rendered with `paused={null}`, `onStatistics`, `onSettings`, `lastSession={null}`
  and `firstUse`, Then the output contains exactly one `<p class="home-first-use">No sessions yet — start a new game to begin training.</p>`
  (the literal string, em dash U+2014, equal to `FIRST_USE_MESSAGE`), positioned after `</nav>` inside
  `<div class="home-body">`, no `home-snapshot` and no `Last session`, and the nav markup equals the render
  without `firstUse`; the number of `<button` is unchanged. With `paused={{ summary }}` and `onResume` added, the
  message is still shown and the menu titles are New game, Resume session, Statistics, Settings. With
  `lastSession={homeSnapshot(LATEST)}` (TASK-2.16 fixture) and `firstUse`, the `home-snapshot` section is shown
  and no `home-first-use` and no `No sessions yet` exist (A-4). With `firstUse` omitted or `false`, the output is
  byte-identical to the same render without the prop, for every prop combination of
  `tests/ui/home-snapshot.acceptance.test.tsx:129-135`.
- Verification: acceptance `tests/ui/home-first-use.acceptance.test.tsx::home shows the first-use message only when no session has ended`

### SPEC-02: Fresh install shows the first-use message and no snapshot
- Verifies: AC#1, DoD#1, DoD#7, DoD#8
- Behaviour: Given a fresh browser context, When `/` is opened and the Main menu leaves `data-paused="loading"`,
  Then `page.getByText('No sessions yet — start a new game to begin training.', { exact: true })` is visible
  exactly once inside `main`, there is no region `Last session` and no `Open session report` button, the Main
  menu buttons are New game, Statistics, Settings, the message is not reached by Tab from the heading (Tab order
  New game, Statistics, Settings), axe reports no serious or critical violations, and every request goes to the
  app's own origin.
- Verification: acceptance `e2e/home-first-use.spec.ts::a fresh install shows the first-use message and no snapshot`

### SPEC-03: A paused session alone keeps the first-use message
- Verifies: AC#2, DoD#1, DoD#7
- Behaviour: (seeded) Given the app loaded once, a paused 6-player Mixed $4/$8 session record seeded into
  `sessions` (built as in `e2e/home-snapshot.spec.ts:218-226`) and nothing in `reports`, and the page reloaded,
  When Home is shown, Then `Resume session` is shown with the paused summary, the first-use message is visible and
  there is no `Last session` region. (played) Given a fresh browser with the paused clock, When the user chooses
  New game → Start game, plays hand 1 to its result and uses the Table's Home control (pausing the session), Then
  Home shows `Resume session`, the first-use message and no `Last session` region; after `page.reload()` the same.
- Verification: acceptance `e2e/home-first-use.spec.ts::a paused session and no ended session keep the first-use message`

### SPEC-04: After the first session ends the message is gone and the snapshot shows
- Verifies: AC#3, DoD#1, DoD#7
- Behaviour: Given a fresh browser with the paused clock and Home showing the first-use message, When the user
  plays hand 1 and chooses Leave table, then Back to Home, Then Home shows the `Last session` region with line
  `Cash · 6 players · $4/$8` and tile `Hands 1`, and `No sessions yet` appears nowhere on the page (count 0).
  After `page.reload()` the region is shown and the message count is still 0.
- Verification: acceptance `e2e/home-first-use.spec.ts::ending the first session replaces the first-use message with the snapshot`

### SPEC-05: isFirstUse is true only for an empty reports store
- Verifies: AC#1, AC#2, AC#3, DoD#1, DoD#4
- Behaviour: `isFirstUse(findLatestReport([]))` → `true`. `isFirstUse(findLatestReport([LATEST]))` → `false`.
  `isFirstUse(findLatestReport([{ sessionId: '2'.repeat(32), gameType: 'ring' }]))` → `false` (rejected only,
  A-1). `isFirstUse(findLatestReport([OLDER, 'x']))` → `false`. `isFirstUse({ report: null, rejected: [] })` →
  `true`.
- Verification: unit `tests/table/home-first-use.test.ts::isFirstUse is true only when no report is stored`

### SPEC-06: Earlier Home render tests pass unchanged
- Verifies: AC#3, DoD#1
- Behaviour: Given the change, When `tests/ui/home*.acceptance.test.tsx` run, Then all pass with no file edited
  (in particular `tests/ui/home-snapshot.acceptance.test.tsx:119-124,137-142` and
  `tests/ui/home.acceptance.test.tsx:26`).
- Verification: integration `npx vitest run tests/ui/home.acceptance.test.tsx tests/ui/home-resume.acceptance.test.tsx tests/ui/home-settings.acceptance.test.tsx tests/ui/home-statistics.acceptance.test.tsx tests/ui/home-snapshot.acceptance.test.tsx tests/ui/home-snapshot-finish.acceptance.test.tsx tests/ui/home-first-use.acceptance.test.tsx`

### SPEC-07: Unreadable stored reports show neither the message nor a panel
- Verifies: AC#3, DoD#1
- Behaviour: Given the app loaded once and only the invalid value `{ sessionId: '2'.repeat(32), gameType: 'ring' }`
  seeded into `reports`, and the page reloaded, When the Main menu leaves `loading` and one console error starting
  `Session report could not be read` has been logged, Then neither `No sessions yet` nor a `Last session` region is
  shown and New game opens Game Config (A-1).
- Verification: acceptance `e2e/home-first-use.spec.ts::unreadable stored reports show neither the first-use message nor a snapshot`

### SPEC-08: The message fits Home at 1280×720 with default and wide fonts
- Verifies: AC#1, DoD#7
- Behaviour: Given a fresh install at viewport 1280×720, for each of the fonts `default` and `wide` (the stand-in
  `* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }` added via `page.addStyleTag`), When Home
  shows the message, Then its bounding box lies inside 0 ≤ x, x + width ≤ 1280 and 0 ≤ y, y + height ≤ 720; it
  does not overlap the Main menu's box; its top is at or below the menu's top; its left
  edge is at or right of the menu's right edge (side by side); the element's `scrollWidth ≤ clientWidth` (no
  clipped text); and `document.documentElement.scrollWidth ≤ 1280` (no horizontal scroll).
- Verification: acceptance `e2e/home-first-use.spec.ts::the first-use message fits home at 1280x720 with default and wide fonts`

### SPEC-09: Lint, typecheck, tests, coverage and the headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then lint, typecheck and tests pass with zero errors, coverage
  thresholds hold, `src/table/home-snapshot.ts` gains no import, and `src/engine`, `src/bots`, `src/advice`,
  `src/stats` are not modified.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: Full suites, CI green and documentation published
- Verifies: DoD#1, DoD#10, DoD#11
- Behaviour: Given the branch is pushed, When CI runs, Then every job is green (unit and e2e in Chromium and
  WebKit) with no locked test edited. `docs/ui/home-snapshot.md` has a "First use" section stating the exact text,
  when it shows (empty reports store only; not while loading, after a failed read or with only unreadable
  reports — A-1), that a paused session or a 0-hand session keeps it (A-2), and that the snapshot replaces it
  in place; the TASK-2.17 "Not yet" bullet is removed; a story doc is published with `backlog doc create`.
- Verification: manual CI run on branch `doit/TASK-2.17` and `backlog doc list --plain`

### SPEC-11: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: The golden-spot suite is unaffected (no advice change) and keeps passing in `npm test`; engine, bots
  and advice are unchanged, so the 10,000-hand playtest is unaffected; no strategy content is added (the text is
  REQ-003.3's); no new screen or dialog and no service worker exists yet.
- Verification: manual Judge confirms `git diff --stat main -- src/engine src/bots src/advice src/stats` is empty and the golden tests pass in `npm test`

## 7. Edge cases
- Fresh install / empty store: message (SPEC-02, SPEC-05).
- Paused session only: message plus Resume (SPEC-03).
- Session left with 0 hands: no report → message stays (A-2; covered by the store rule, SPEC-05).
- First session just ended → Back to Home: Home waits for table writes, then reads the new report; message gone
  (SPEC-04).
- Read pending: neither shown, so no flash of the message before a snapshot (A-1; SPEC-01 `firstUse` absent).
- Read fails / only unreadable reports: neither shown (A-1; SPEC-05, SPEC-07).
- Snapshot and `firstUse` both passed: snapshot wins (A-4; SPEC-01).
- Wide system fonts at 1280×720: fits, no overlap or clipping (SPEC-08).
- Two tabs: each Home show re-reads; acceptable. Network / permissions: N/A (local only).

## 8. Security considerations
- No new trust boundary: the decision uses the already-validated result of `findLatestReport`. The message is a
  constant rendered as React text. No new dependencies, network (SPEC-02 checks origin), randomness, secrets or
  logs.

## 9. Non-functional
- No extra storage read (reuses the one `getAll` per Home show). No speed or scale checks added; new tests run in
  seconds in the normal suites.
- Accessibility: static text, contrast ≥ 4.5:1 (#A7AEB8 on #1A1D22 ≈ 7.6:1); axe zero serious/critical on
  first-use Home (SPEC-02).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173` in a fresh profile (or `npm run dev`)
- New tests:
  - `tests/table/home-first-use.test.ts` → SPEC-05
  - `tests/ui/home-first-use.acceptance.test.tsx` → SPEC-01 (SPEC-06 runs it with the existing Home render tests)
  - `e2e/home-first-use.spec.ts` → SPEC-02, SPEC-03, SPEC-04, SPEC-07, SPEC-08
- E2E: wait for `menu` `data-paused` to leave `loading` and then for the message (or the region) before asserting
  absence of the other, so an absence check cannot pass during the pending read. Seeding: load `/` once, then
  `page.evaluate(seedStoredSessions | seedStoredReports, [...])`, then `page.reload()`.
- Judge end-to-end scenario: fresh browser → Home shows "No sessions yet — start a new game to begin training."
  beside the menu and no Last session panel. New game → Start game, play a hand, use the Home control: Home shows
  Resume session and still the message. Resume, finish the hand, Leave table, Back to Home: the message is gone
  and the Last session panel shows Hands 1 (or more). Reload: panel, no message. Repeat the first step at
  1280×720 with the wide-font stand-in: the message sits beside the menu, unclipped, no horizontal scroll.

## 11. Open questions
- None. Q-1 resolved: option (a), Approved by Q-1 (D-2).

## 12. Clarifications log
See `doit/TASK-2.17/qa.md`.
