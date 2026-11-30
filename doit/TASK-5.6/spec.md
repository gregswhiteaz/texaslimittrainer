# Spec: TASK-5.6 — See the level on Home's Resume entry for a paused sit-and-go

Status: READY (approved 2026-11-30)
Task: TASK-5.6 · Parent/epic: TASK-5 · Requirements: REQ-002 (REQ-002.4, REQ-002.6) · Dream: limit-holdem-trainer

## 1. Summary
Home's Resume session subtitle (`resumeSummary`) shows the current level of a paused sit-and-go in place of the
stake, e.g. `Sit-and-go · 6 players · Level 3 · 24 hands · paused` (REQ-002.6). The level is derived from the
stored `handsPlayed` in the same way `restoreSession` picks the level it resumes at. So the Resume entry always
names the level the next hand will be dealt at. Cash subtitles are unchanged.

## 2. Scope
- In scope:
  - `resumeSummary` in `src/table/table-view.ts`: for a sit-and-go, the third segment becomes `Level n`
    (n = `sitAndGoLevel(handsPlayed + 1)`) instead of the limits (approved by Q-1, Q-2).
  - The two locked tests that pin the old sit-and-go Resume subtitle are re-pinned (approved by Q-3; both already unlocked).
  - A new unit-level acceptance test and a new Playwright spec for the Home Resume entry.
- Not doing:
  - Any change to the cash subtitle, the Table header (`headerText`, TASK-5.5), `limitsText`, `HomeScreen.tsx`,
    `App.tsx`, `EndSessionDialog.tsx` or CSS.
  - Reading the stored `record.level` field. Changing the session record format or `parseSessionRecord`.
  - A countdown ("n hands to next level") on the Resume entry.
  - Docs edits during the build. `docs/storage/sessions.md:152-153` is updated in the docs phase (§10).
- Scope budget: files=5, lines=220

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The level shown is `sitAndGoLevel(handsPlayed + 1)`, the level of the next hand to be dealt. The stored `record.level` is not read. | yes | `restoreSession` resumes at `handsPlayed + 1` and ignores the stored level (TASK-5.4 A-2, `src/table/session-record.ts:74`, `:152`). So Resume names the level the resumed header will show. Paused after hand 24 → hand 25 → Level 3 (AC#1). Paused after hand 30 → hand 31 → Level 4, which matches TASK-5.5 SPEC-05/hand 31. `parseSessionRecord` checks only that `level` is a whole number ≥ 1 (`session-record.ts:252`), so a tampered `level` cannot make the Resume text disagree with the resumed table. | Read `record.level`. Or use the level of the last completed hand (`sitAndGoLevel(max(handsPlayed, 1))`), which would show Level 3 after hand 30. |
| A-2 | The trailing `· paused` stays, as on the cash subtitle. The story's example `Sit-and-go · 6 players · Level 3 · 24 hands` is the short form. | yes | TASK-2.6's story gave its cash example as `Cash · 6 players · $4/$8 · 132 hands`, also without `· paused`, and shipped `· paused` (`src/table/table-view.ts:104-108`). The two game types keep one format. | Drop `· paused` for sit-and-go only. |
| A-3 | The New-game confirm dialog, which shows the same `resumeSummary` text (`src/ui/App.tsx:390`, `src/ui/config/EndSessionDialog.tsx:4`), shows the level too. No separate test, because both use the same function. | yes | One summary for the paused session everywhere. Every existing confirm-dialog test uses a cash session (`e2e/new-game-confirm.spec.ts:23`, `tests/ui/end-session-dialog.acceptance.test.tsx:10`). | A separate dialog-only format. |
| A-4 | No new layout check. The new sit-and-go subtitle is never longer than the one it replaces. The longest new one is `Sit-and-go · 10 players · Level 10 · 100 hands · paused`. The old one with the same values is `… · 600/1,200 · …`. | yes | `Level 10` (8 chars) replaces limits of 5–9 chars (`20/40`..`600/1,200`). Levels 1–3 add up to 3 chars over `20/40`..`40/80`, which is less than the cash `$10/$20` subtitle the Home menu already shows (`e2e/resume.spec.ts:247`). | A wide-font Playwright fit check like TASK-5.5 SPEC-08. |

## 3. Current system
- `src/table/table-view.ts:104-109` `resumeSummary(record)` returns
  `${GAME_LABEL[gameType]} · ${players} players · ${limitsText(config, handsPlayed + 1)} · ${hands} · paused`,
  with `1 hand` for one. Its callers are `src/ui/App.tsx:195` (Home's `paused.summary`) and `src/ui/App.tsx:390`
  (New-game confirm dialog). `src/ui/home/HomeScreen.tsx:82-84` renders it in
  `<span class="menu-subtitle">` inside the `Resume session` button (codebase).
- `src/table/table-view.ts:4` already imports `sitAndGoLevel` and `SIT_AND_GO_LEVELS` from
  `src/engine/sit-and-go.ts`. `sitAndGoLevel(h)` is `min(ceil(h/10), 10)` and throws only for h < 1
  (`src/engine/sit-and-go.ts:29-34`). `handsPlayed` is a whole number from 0 to `MAX_SESSION_COUNT`
  (`src/table/session-record.ts:247`), so `handsPlayed + 1 ≥ 1` and the call never throws (codebase).
- The stored record: `level` is "the sit-and-go level of the next hand to be dealt (handsPlayed + 1)"
  (`src/table/session-record.ts:74-75`, `:165`). `sessionRecord(table, meta)` sets `handsPlayed = handNumber - 1`
  (`:152`) (codebase).
- Tests: Vitest (`npm test` = `vitest run --coverage`), Playwright in Chromium and WebKit
  (`playwright.config.ts:13-15`), `npm run lint` (sync-copies + eslint + prettier), `npm run typecheck` (tsc).
  `*.acceptance.test.*` files run on every push (`package.json` `test`). Slow checks are opt-in through
  `TLH_SLOW_TESTS=1` (`test:slow`, `e2e:slow`). This story adds none.
- Existing code to reuse:
  - `src/engine/sit-and-go.ts` → `sitAndGoLevel` (no new level arithmetic).
  - `src/table/table-view.ts` → `GAME_LABEL`, `limitsText` (cash branch unchanged).
  - `src/table/session.ts` `seatSession` + `src/table/session-record.ts` `sessionRecord` → build records for tests,
    as in `tests/table/sit-and-go-levels.acceptance.test.ts:280-286` and `e2e/sit-and-go-level-header.spec.ts:41-47`
    (`seededSession(handsPlayed, players)`).
  - `e2e/support/hand-records.ts:84` `seedStoredSessions` → store the paused record in the browser.
  - `e2e/support/axe.ts:10` `expectNoSeriousAxeViolations` → axe on Home.
  - `e2e/home-snapshot.spec.ts:228-233` → pattern for waiting on `data-paused="shown"` and reading the Resume
    button text.
- Tests that pin the Resume subtitle text (grep of `tests/` and `e2e/` for `· paused`, `hands · paused`,
  `resumeSummary`, `30/60`):
  - **Break, must edit (sit-and-go Resume subtitle):**
    - `tests/table/resume.acceptance.test.ts:104-106`. Locked, owner TASK-2.6. Expects
      `Sit-and-go · 6 players · 20/40 · 3 hands · paused`.
    - `tests/table/sit-and-go-levels.acceptance.test.ts:284-286`. Locked, owner TASK-5.4. Expects
      `Sit-and-go · 6 players · 60/120 · 30 hands · paused`.
  - **Unaffected (cash subtitle, no edit):** `tests/table/resume.acceptance.test.ts:96-103`;
    `tests/ui/home-resume.acceptance.test.tsx:16`, `home-settings.acceptance.test.tsx:33`,
    `home-statistics.acceptance.test.tsx:28`, `home-snapshot.acceptance.test.tsx:128`,
    `end-session-dialog.acceptance.test.tsx:10`, `tests/ui/play-money.test.ts:49`; e2e `resume`, `home-control`,
    `history`, `pause-history`, `play-money`, `new-game-confirm`, `error-recovery`, `error-recovery-history`,
    `observed-resume`, `rebuy`, `bust-continue`, `leave-mid-hand`, `session-report`. All of them pin `Cash · …`.
    `e2e/home-snapshot.spec.ts:232` computes `resumeSummary(paused)` from a cash record, so it follows the code.
  - **Unaffected (other screens):** `tests/table/session-report.acceptance.test.ts:108` and
    `e2e/report-finish.spec.ts:39` pin the Session Report header `Sit-and-go · 6 players · 20/40 · n hands` (no
    `paused`; different function). The sit-and-go e2e specs (`sit-and-go-*`, `statistics-sit-and-go`,
    `home-snapshot-finish`, `short-stack`) find the button by `name: /^Resume session/` only.
    `tests/ui/table-copy.ts` lists Table-screen copy only, not Home.
  - No unlocked test needs editing.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Sit-and-go subtitle: `Sit-and-go · {n} players · Level {L} · {h} hands · paused`. The level replaces the limits. | Keep the limits too: `… · Level 3 · 40/80 · 24 hands · paused`. | REQ-002.6 says "instead of the stake". The story example has no limits. TASK-5.4 A-3 planned for TASK-5.6 to replace the limits. | yes | user (Q-1, auto-accepted) |
| D-2 | Level 10 reads plain `Level 10`, with no `(final)`. | `Level 10 (final)` as in the header (REQ-008.12). | AC#2 says `Level 10`. REQ-008.12 covers the header only. The Resume entry has no countdown, so `(final)` has nothing to explain. | yes | user (Q-2, auto-accepted) |
| D-3 | The level comes from `handsPlayed` (A-1), not from the stored `level`. | Read `record.level`. | One source of truth, the same as restore. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/table-view.ts` — `resumeSummary` sit-and-go branch, and its doc comment at `:104`.
- `tests/table/resume.acceptance.test.ts` — locked (TASK-2.6). Edit `:104-106` expected string only.
- `tests/table/sit-and-go-levels.acceptance.test.ts` — locked (TASK-5.4). Edit `:284-286` expected string only.
- `tests/table/resume-level.acceptance.test.ts` — new (SPEC-01..SPEC-04).
- `e2e/sit-and-go-resume-level.spec.ts` — new (SPEC-05).

### Components, interfaces and data
- `resumeSummary(record: SessionRecord): string`. The signature is unchanged. It is a pure function and never
  throws for a parsed record.
  ```ts
  const stake =
    config.gameType === 'cash' ? limitsText(config, handsPlayed + 1) : `Level ${sitAndGoLevel(handsPlayed + 1)}`;
  return `${GAME_LABEL[config.gameType]} · ${config.players} players · ${stake} · ${hands} · paused`;
  ```
- The doc comment becomes: `Home's Resume subtitle: "Cash · 6 players · $4/$8 · 132 hands · paused";
  "Sit-and-go · 6 players · Level 3 · 24 hands · paused" (REQ-002.6, level of the next hand); "1 hand" for one.`
- No data or storage changes.

### Rules and algorithms
- L = `sitAndGoLevel(handsPlayed + 1)` = min(ceil((handsPlayed + 1) / 10), 10). Worked values:

  | handsPlayed | next hand | subtitle (6 players) |
  |---|---|---|
  | 0 | 1 | `Sit-and-go · 6 players · Level 1 · 0 hands · paused` |
  | 1 | 2 | `Sit-and-go · 6 players · Level 1 · 1 hand · paused` |
  | 3 | 4 | `Sit-and-go · 6 players · Level 1 · 3 hands · paused` |
  | 9 | 10 | `Sit-and-go · 6 players · Level 1 · 9 hands · paused` |
  | 10 | 11 | `Sit-and-go · 6 players · Level 2 · 10 hands · paused` |
  | 24 | 25 | `Sit-and-go · 6 players · Level 3 · 24 hands · paused` (AC#1) |
  | 30 | 31 | `Sit-and-go · 6 players · Level 4 · 30 hands · paused` |
  | 89 | 90 | `Sit-and-go · 6 players · Level 9 · 89 hands · paused` |
  | 90 | 91 | `Sit-and-go · 6 players · Level 10 · 90 hands · paused` |
  | 95 | 96 | `Sit-and-go · 6 players · Level 10 · 95 hands · paused` (AC#2) |
  | 150 | 151 | `Sit-and-go · 6 players · Level 10 · 150 hands · paused` |
- Cash: unchanged, e.g. `Cash · 6 players · $4/$8 · 132 hands · paused`.

### Error handling and configuration
- None new. Invalid stored records are rejected by `parseSessionRecord` before Home sees them (TASK-2.14).

## 6. Behaviour specification

### SPEC-01: A sit-and-go paused after hand 24 shows Level 3 and 24 hands, with no stake
- Verifies: AC#1, DoD#1
- Behaviour: Given a 6-player sit-and-go record built by `sessionRecord({ ...seatSession({ gameType:
  'sit-and-go', players: 6 }), handNumber: 25 }, meta)` (handsPlayed 24), When `resumeSummary` is called, Then it
  returns exactly `Sit-and-go · 6 players · Level 3 · 24 hands · paused`. The text contains `Sit-and-go`,
  `6 players`, `Level 3` and `24 hands`. It contains no `$`, no `/` and none of the limits `40/80` or `20/40`.
  The same record with 9 players reads `Sit-and-go · 9 players · Level 3 · 24 hands · paused`.
- Verification: acceptance `tests/table/resume-level.acceptance.test.ts::a sit-and-go paused after hand 24 shows Level 3 and 24 hands with no stake`

### SPEC-02: A sit-and-go paused after hand 95 shows Level 10
- Verifies: AC#2, DoD#1
- Behaviour: Given a 6-player sit-and-go record with handsPlayed 95, When `resumeSummary` is called, Then it
  returns exactly `Sit-and-go · 6 players · Level 10 · 95 hands · paused`, with no `(final)` (D-2). handsPlayed
  90 and 150 also read `Level 10`.
- Verification: acceptance `tests/table/resume-level.acceptance.test.ts::a sit-and-go paused after hand 95 shows Level 10`

### SPEC-03: The level is the next hand's level at every boundary, and the stored level field is not read
- Verifies: AC#1, AC#2
- Behaviour: Given 6-player sit-and-go records with handsPlayed 0, 1, 3, 9, 10, 30, 89 and 90, When
  `resumeSummary` is called, Then each returns the §5 Rules table row exactly (Level 1, 1, 1, 1, 2, 4, 9, 10;
  `1 hand` for one). For every handsPlayed from 0 to 100 the text contains `Level ${sitAndGoLevel(handsPlayed + 1)}`
  (101 pure calls, no hands played). Given the handsPlayed-24 record with its `level` field replaced by 7, Then
  the text still reads `Level 3` (A-1).
- Verification: acceptance `tests/table/resume-level.acceptance.test.ts::the level is the next hand's level at each boundary and ignores the stored level`

### SPEC-04: A cash Resume subtitle is unchanged
- Verifies: AC#1
- Behaviour: Given a 6-player $4/$8 cash record with handsPlayed 132, When `resumeSummary` is called, Then it
  returns `Cash · 6 players · $4/$8 · 132 hands · paused` and contains no `Level`.
- Verification: acceptance `tests/table/resume-level.acceptance.test.ts::a cash Resume subtitle keeps its stake and shows no level`

### SPEC-05: In the browser, Home's Resume entry shows the paused sit-and-go's level
- Verifies: AC#1, AC#2, DoD#1, DoD#7, DoD#8, DoD#12
- Behaviour: In Chromium and WebKit, with requests recorded:
  - (a) Given a 6-player sit-and-go record with handsPlayed 24, stored through `seedStoredSessions` as the only
    paused session, When Home is reloaded and `Main menu` has `data-paused="shown"`, Then the `Resume session`
    button's `.menu-subtitle` has exact text `Sit-and-go · 6 players · Level 3 · 24 hands · paused`. The
    button does not contain `40/80`. axe reports zero serious or critical violations.
  - (b) Given the stored record is replaced by one with handsPlayed 95, When Home is reloaded, Then the subtitle
    has exact text `Sit-and-go · 6 players · Level 10 · 95 hands · paused`.
  - (c) Clicking `Resume session` in state (b) opens the Table, and its header starts with
    `Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #96`. This checks that Resume and the table
    agree (A-1).
  - Every recorded request is to `http://localhost:4173`.
  The test is capped: two seeded records, one resume, no hands played to completion.
- Verification: acceptance `e2e/sit-and-go-resume-level.spec.ts::Home's Resume entry shows the paused sit-and-go's level`

### SPEC-06: Existing Resume pins move to the level subtitle, and every check stays green
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#10
- Behaviour: Given the subtitle change, When every check runs, Then all of these hold:
  - `tests/table/resume.acceptance.test.ts:104-106` expects `Sit-and-go · 6 players · Level 1 · 3 hands · paused`.
  - `tests/table/sit-and-go-levels.acceptance.test.ts:284-286` expects
    `Sit-and-go · 6 players · Level 4 · 30 hands · paused`.
  - No other line in those files changes.
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0. The golden-spot suite passes unchanged.
  - Coverage stays ≥ 90% in engine/bots/advice/statistics and ≥ 70% overall.
  - No engine, bot or advice file changes, so `src/engine/**` imports no UI code and the 10,000-hand playtest
    still reports zero invariant violations.
  - No new dependencies or network requests. CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run playtest -- --game sng --size 9 --hands 10000 --seed 7`

### SPEC-07: Documentation
- Verifies: DoD#9, DoD#11
- Behaviour: The story doc is published to Backlog.md. It covers the subtitle format, the next-hand level rule
  (A-1), and Level 10 without `(final)`. `docs/storage/sessions.md:152-153` gains the sit-and-go example. No
  strategy content is added, so DoD#9 is N/A.
- Verification: manual `backlog doc list --plain` shows the TASK-5.6 story doc

## 7. Edge cases
- 0 hands played (new sit-and-go closed during hand 1): `Level 1 · 0 hands` (SPEC-03).
- One hand: `1 hand` (SPEC-03).
- Level boundaries 9/10 and 89/90 played, and beyond the schedule (150): SPEC-02, SPEC-03.
- Tampered or stale `level` field: ignored (SPEC-03, A-1).
- Busted seats / fewer players left: `players` is the configured table size, as today. Unchanged and N/A.
- Invalid record: rejected before Home by `parseSessionRecord` (unchanged). N/A.
- Concurrency, permissions, dependency failure: N/A. This is a pure text function.

## 8. Security considerations
- Trust boundary: the stored session record from IndexedDB. Only `handsPlayed`, which is validated as a whole
  number from 0 to `MAX_SESSION_COUNT` (`src/table/session-record.ts:247`), reaches the new text. It goes
  through `sitAndGoLevel`, so the output is a digit string from 1 to 10. React escapes the text. The unvalidated
  meaning of `level` is not used.
- No new dependencies, secrets, logging, network or randomness. N/A.

## 9. Non-functional
- No performance change: one integer computation per Home render. No slow tests added, and nothing is added to
  `TLH_SLOW_TESTS`.
- Layout: the subtitle is not longer than today's (A-4). No new layout check.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview -- --port 4173`, then play a sit-and-go, go Home, and read the Resume session entry
- New tests (path → SPEC ids):
  - `tests/table/resume-level.acceptance.test.ts` → SPEC-01..SPEC-04 (every push; pure calls only).
  - `e2e/sit-and-go-resume-level.spec.ts` → SPEC-05 (every push, Chromium and WebKit).
- Existing tests to edit (approved by Q-3; the orchestrator has already run both unlocks below). Change only the
  listed lines:
  - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.6 tests/table/resume.acceptance.test.ts --reason "TASK-5.6 AC#1: the sit-and-go Resume subtitle shows Level 1 instead of 20/40; :104-106 expected string only"`
  - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-5.4 tests/table/sit-and-go-levels.acceptance.test.ts --reason "TASK-5.6 AC#1: the sit-and-go Resume subtitle shows Level 4 instead of 60/120; :284-286 expected string only"`
- No unlocked test needs editing (§3).
- Run these unedited e2e specs too: `resume`, `home-snapshot`, `new-game-confirm`, `sit-and-go-level-header`,
  `sit-and-go-finish`, `sit-and-go-leave`.
- Judge's end-to-end scenario:
  1. `npx playwright test e2e/sit-and-go-resume-level.spec.ts e2e/resume.spec.ts e2e/new-game-confirm.spec.ts e2e/sit-and-go-level-header.spec.ts`
     passes in both browsers.
  2. `npm run build && npm run preview -- --port 4173`. In a fresh profile choose New game → Sit-and-go →
     2 players → Start game. Fold through hands until the header reads `Hand #12` (Level 2), then choose Home.
     The Resume session entry reads `Sit-and-go · 2 players · Level 2 · 11 hands · paused`, with no `30/60`.
     Click it. The header reads `Level 2 · 30/60 · 9 hands to next level · Hand #12`.
  3. Go Home again. Choose New game → Start game. The confirm dialog shows the same `… · Level 2 · 11 hands · paused`
     summary (A-3). Cancel.

## 11. Open questions
- none (Q-1..Q-3 answered in `doit/TASK-5.6/qa.md`)

## 12. Clarifications log
See `doit/TASK-5.6/qa.md`.
