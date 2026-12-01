---
id: doc-268
title: 'TASK-5.12: End a finished sit-and-go that was left before its report opened'
type: other
created_date: '2026-12-01T20:38:00Z'
updated_date: '2026-12-01T20:38:00Z'
---
# TASK-5.12: End a finished sit-and-go that was left before its report opened

Status: Done · Completed: 2026-12-01 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-003 (003.2, 003.5), REQ-008 (008.6, 008.13), REQ-044.7 · Branch: doit/TASK-5.12

## What was asked
A sit-and-go stores the user's `finishingPosition` with its final hand. The session is ended (`endedAt` plus a Session Report) 1.5 s later, or when See results is chosen. If the user pressed Home or closed the tab inside that 1.5 s, the end never happened. The Home snapshot then skipped that sit-and-go and its report could not be opened (Statistics still counted it).
- AC#1: when Home next loads, such a session is ended with its Session Report written, and the Last session panel shows its Result.
- AC#2: a later Home load does not end it again, and no second report exists.

Spec: doit/TASK-5.12/spec.md.

## Assumptions made without asking — please review
**Q-1 (auto-accepted, touches stored data): Home now ends any finished-but-unended sit-and-go it finds in the browser, at that session's own `updatedAt`.** This also applies once to any such record already stored from before this build. It only adds data (`endedAt` and a report). It deletes nothing, changes no stored format and does not bump the DB version. To reverse, remove the `endFinishedSessions()` call in `src/ui/App.tsx`. Reports already written stay.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| D-1 (Q-1) | End such a session at its own `updatedAt` (not "now"), through the existing `ended` transaction. | yes | `endPausedSessions` already does this. "Now" would let an old left-over report jump ahead of later games in the panel. | Remove the App call. |
| A-1 | "When Home next loads" means every mount of the Home screen. The end runs in the last-session effect after `tableWritesSettled()` and before `latestReport()`. | yes | The panel then shows the Result on the same load. | Run once per launch instead. |
| A-2 | A `ConstraintError` while ending one of these sessions means "already ended" (other tab, double effect). It is skipped silently. | yes | `ended` re-checks `endedAt` in its own transaction, so a lost race writes nothing. This is what makes AC#2 hold under concurrency. | Return it in `rejected` and log it. |
| A-3 (scope extra) | On the ending screen, if `endSession` rejects with `ConstraintError` and a stored report exists, show that report instead of Home. | yes | Without it, a tab still waiting out its 1.5 s (or See results) after another tab's Home ended the session would land on Home. This story would have introduced that regression. | Accept the tab going Home. |
| A-4 | Sessions are ended in ascending `updatedAt`, one transaction each. A non-constraint failure goes into `rejected` and doesn't stop the rest. | yes | Same rule as `endPausedSessions`. Deterministic for tests. | Stop at first failure. |
| A-5 | Stored values failing `parseSessionRecord` are skipped silently. | yes | `pausedSession()` already logs them on the same load. | Return them in `rejected`. |
| D-2 | A new `SessionEnder.endFinishedSessions()` store method called by App. `latestReport()` and `pausedSession()` stay read-only. | no | Keeps read paths pure and the method testable alone. | n/a |
| D-3 | The call is chained into the last-session effect, not the paused-session effect. | no | The panel must read reports after the end commits. | n/a |
| D-4 | Only records with `handsPlayed >= 1` are ended. | no | The parser accepts a 0-hand record with a position. The guard keeps `ended`'s 0-hand delete path out of reach, so "adds only" holds for tampered data too. | n/a |

## Clarifications and decisions
- Q-1 (autopilot, 2026-12-01): may Home end a finished-but-unended sit-and-go, and at what time? Auto-accepted as recommended: yes, at `updatedAt`. The alternatives were to end at "now", end only records written after this build (needs a format change), or leave them unended. Details in doit/TASK-5.12/qa.md.
- D-1 to D-4 are in the table above.

## What was built
How it works: on each Home load, once pending table writes have settled, App calls `endFinishedSessions()`. This does one read-only `getAll` on `sessions` and keeps valid, unended records that have a `finishingPosition` and `handsPlayed >= 1`. It ends each, oldest `updatedAt` first, through the existing `ended` transaction at its own `updatedAt`. Then `latestReport()` runs and the panel shows the Result. A second load finds nothing to end and writes nothing. Statistics counts do not change.

- `src/table/session-report.ts` → `FinishedSessionsEnd` result type and `SessionEnder.endFinishedSessions()`.
- `src/storage/hand-store.ts` → `endFinishedSessions()`. `ConstraintError` is skipped (A-2). Other failures go in `rejected` (A-4).
- `src/ui/App.tsx` → Home's last-session effect runs `endFinishedSessions()` (logging failures) before `latestReport()`. The ending effect shows the stored report on a `ConstraintError` when one exists (A-3).
- `tests/storage/end-finished.acceptance.test.ts` (SPEC-03), `tests/storage/end-finished.test.ts` (SPEC-04, 05), `e2e/sit-and-go-left-finish.spec.ts` (SPEC-01, 02, 06, 07) → new tests.
- `docs/storage/reports.md`, `docs/storage/sessions.md` → the new end path, the A-3 fallback and the tests.

No new dependencies, no new user-visible text (console messages only), no format change. Not touched: `endPausedSessions`, `findPausedSession`, `homeSnapshot`, the Table and its 1.5 s timer.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1: Home inside the 1.5 s ends the sit-and-go and shows its Result | Playwright, Chromium and WebKit | PASS | Panel shows Result 3rd of 6, no Resume, 1 report with `endedAt` = `updatedAt`, no later report screen, axe clean, same-origin only. Judge holdout also ran Home at 1.0 s and right after the result on a real clock. |
| SPEC-02 | AC#2: later Home loads write nothing | Playwright | PASS | Sessions and reports deep-equal after a reload and a Statistics round trip. |
| SPEC-03 | Ends only finished, unended sit-and-gos, once | Storage acceptance test | PASS | Includes cash, running sit-and-go and ended records untouched, and `trendData` unchanged. |
| SPEC-04 | Concurrent ends write one report | Storage unit test | PASS | Double call: second `ConstraintError` skipped, one report. |
| SPEC-05 | `updatedAt` ordering, invalid and 0-hand values untouched | Storage unit test | PASS | D-4 guard checked. |
| SPEC-06 | Tab closed in the window, ended on next launch | Playwright | PASS | Left-over record dated 2026-11-22. |
| SPEC-07 | Another tab's Home ends first, this tab still opens the report | Playwright | PASS | A-3 fallback. |
| SPEC-08 | Lint, typecheck, tests, coverage | `npm run lint`, `npm run typecheck`, `npm test` | PASS | 488 files passed (12 skipped), 1946 tests passed (69 skipped), coverage thresholds hold. |
| SPEC-09 | All Playwright tests and the statistics speed check | `npx playwright test`, `TLH_SLOW_TESTS=1 npx playwright test e2e/statistics-speed.spec.ts` | PASS | 755 passed, 33 skipped (opt-in), 0 failed. Statistics speed run alone: p95 232 ms over 200 opens. |

- Gate: 1 run (build-1), PASS, 690 changed lines in 8 source/test/doc files.
- Judge: 1 round, PASS on all 9 items and end to end. Test integrity check passed (locked tests unchanged). No locked-test edits were made. The judge also saw paused cash and a running sit-and-go stay resumable with no `endedAt` and no report, and nothing was ever deleted.
- Branch CI failed once on `e2e/settings-overlay.spec.ts:315` (WebKit, timing, from TASK-12.3). It is unrelated to this change and the failed job passed on re-run (judge finding J-1-01, LOW).

## Review
Round 1: no blocking findings (code and security). The review found 2 NITs.

### Non-blocking review notes (deliberately not fixed)
- NIT (code), `src/storage/hand-store.ts:554`: no test covers the ascending `updatedAt` order (A-4), because every test stores at most one endable record. No SPEC item requires the order. The judge's holdout did cover it.
- NIT (security), `src/storage/hand-store.ts:186`: the `handsPlayed >= 1` and `finishingPosition` filter runs in a separate read, not again inside `ended()`'s transaction. It is unreachable in the app, because nothing lowers `handsPlayed` on an existing record. Anyone who can rewrite the record in DevTools could already delete it directly.

## How to try it
- `npm test` and `npx playwright test e2e/sit-and-go-left-finish.spec.ts`.
- By hand: finish a sit-and-go (bust or win) and press Home within 1.5 s of the result. Home's Last session panel shows the Result at once. Reload and nothing changes.

## Run metrics
Questions asked: 1 (auto-accepted) · assumptions logged: 5 (A-1 to A-5) plus decisions D-1 to D-4 · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · sendbacks: 0 · changed lines: 690.
Note: `state.json` counters held `questions` 0 and `assumptions` 0 until this doc updated them.

## Known limitations and follow-ups
Trackable:
- [infra] `e2e/settings-overlay.spec.ts:315` failed once on WebKit in branch CI (timing, from TASK-12.3) and passed on re-run. It caused a real CI failure here. Make it deterministic. Owner: TASK-12.3.

Not tracked (below the value bar):
- Add a test for oldest-first ending order (code NIT). The judge's holdout covered it.
- Re-check the filter inside `ended()`'s transaction (security NIT). Unreachable.
- Paused sessions without a `finishingPosition` still stay resumable. This is intended and out of scope.

## Lessons for the factory (proposals — not applied)
- The autopilot Q-1 touches stored data, and it was correct to flag it. `state.json` counters (`questions`, `assumptions`) were not updated during the run. Have the spec step bump them when it writes the Assumptions table and `qa.md`.
