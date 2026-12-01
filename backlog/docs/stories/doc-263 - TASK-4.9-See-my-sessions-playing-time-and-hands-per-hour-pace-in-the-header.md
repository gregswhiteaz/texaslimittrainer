---
id: doc-263
title: 'TASK-4.9: See my session''s playing time and hands-per-hour pace in the header'
type: other
created_date: '2026-12-01T10:49:00Z'
updated_date: '2026-12-01T10:49:00Z'
---
# TASK-4.9: See my session's playing time and hands-per-hour pace in the header

Status: Done · Completed: 2026-12-01 · Epic: TASK-4 — Follow the action at a glance · Milestone: m-2 · Requirements: REQ-072.1, REQ-072.2 (.3 is TASK-10.11) · Branch: doit/TASK-4.9

## What was asked
The Table header shows the session's playing time and, once 10 hands are complete, its hands-per-hour pace. Only time at the table counts. The time is stored with the session record after each hand, and a resumed session continues from the stored value. Spec: doit/TASK-4.9/spec.md.

## Questions auto-accepted and assumptions made without asking — please review
Q-1 to Q-4 were auto-accepted at the recommended option (autopilot, 2026-12-01).

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Text is "Played 5:00", then "Played 5:00 · 120 hands/hr" from 10 hands. m:ss under an hour, h:mm:ss after. Whole-number pace. | yes | Short, matches the header's " · " separator | Edit `clockText` in `src/table/session-clock.ts` |
| Q-2 (persisted-data change) | New optional `playingMs` (whole ms) on SessionRecord. Absent reads as 0. No DB version bump or migration. | yes | Same pattern as `observed` (TASK-8.6). Old builds ignore it. | Stop writing the field; old records are unaffected |
| Q-3 (departs from the task note) | Time is saved only with the start record and each completed hand. Not saved on Home, hide or close. Time in an unfinished hand is lost on pause, like the hand itself. | yes | Home "writes nothing" (locked tests), and a write could race Leave's `endSession` | Add writes on Home/hide (breaks locked home-control and history e2e) |
| Q-4 | Clock stops while the page is hidden and restarts when visible. | yes | A background tab would wreck the pace | Remove the visibility handling in `useSessionClock` |
| A-1 | "At the table" = Table mounted and page visible. It keeps running on the user's turn, in review and in dialogs. | yes | REQ-072.1 excludes only paused time | |
| A-2 | Pace = hands completed ÷ elapsed, rounded. Hands completed includes the hand whose result is showing. Abandoned hands are not counted. | yes | Matches REQ-072.2 | |
| A-3 | Sessions stored before this change resume at 0:00. Their pace can be very high for a while (one-time). | yes | No migration | Hide pace for such sessions |
| A-4 | A stored `playingMs` that is present but invalid makes the record fail to parse. | yes | Same as other numeric fields | Read invalid as 0 |
| A-5 | `playingMs` is whole ms. The start record stores 0. A retried hand write keeps the value from when the hand finished. | yes | | |
| A-6 | Display refreshes once a second in its own component. | yes | Keeps Table render cost | |
| A-7 | Clock line is plain text, no live region. | yes | A status role would clash with the result locator and announce every second | |
| A-8 | Test seam `clockNow` on `TableSessionOptions`. | yes | | |

Recorded deviation: the clock's refresh pauses while a bot action is scheduled (this was the fix for judge finding J-1-01). The header updates as bot actions land, so it can lag up to 3 s at Realistic speed. The stored time is not affected.

## What was built
- `src/table/session-clock.ts` (new): pure clock state, arithmetic, hands completed, pace and text.
- `src/ui/table/useSessionClock.ts` (new): the running clock on `performance.now()`, stopped while hidden and on unmount.
- `src/ui/table/SessionClock.tsx` (new): the `<p class="table-clock">` line, refreshed once a second while `ticking`. The Table turns `ticking` off while a bot action is scheduled.
- `src/table/session-record.ts`: optional `playingMs` written, validated and parsed. No DB version bump.
- `src/ui/table/useTableSession.ts`: owns the clock, writes `playingMs` with the start record and each hand, returns `elapsedMs`.
- `src/ui/table/Table.tsx`, `src/ui/App.tsx` (Resume passes the stored value), `src/ui/styles.css`, `tests/ui/table-copy.ts`.
- The header bar height and the existing header line text are unchanged, so the approved visual baselines stay.

## How it was verified
| SPEC item | Covers | Verification | Result |
|---|---|---|---|
| SPEC-01 to 04, 09 | 5:00 display, resume after 2 h, stored value after hand 30, pace at 10 hands, unchanged layout | `e2e/session-clock.spec.ts` (locked) | Pass |
| SPEC-05 | Paused time left out | headless and e2e acceptance | Pass |
| SPEC-06 | Counts only while shown and visible | `tests/ui/session-clock.acceptance.test.tsx` (locked) | Pass |
| SPEC-07, 08 | Storage and arithmetic | `tests/table/session-clock.test.ts` | Pass |
| SPEC-10 | Rest of the suite | gates | Pass |

- Judge r1 FAIL: the clock's 1 s interval broke three locked realistic-speed e2e tests, and SPEC-07 timed out in CI. Fix: the refresh pauses while a bot action is scheduled (J-1-01), and SPEC-07 got an explicit 30 s timeout (J-1-02). Judge r2 PASS 10/10.
- Gate runs: 2 (build-1, fix-2). Per-gate counts are in doit/TASK-4.9/gates/.

## Review
Rounds r1 and r2: 0 blocking findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR: the `clockNow` seam is unused by tests.
- MINOR: no test covers the SessionClock `ticking` prop.
- MINOR: the display can stall during a slow bot decision (follows from the deviation above).
- MINOR (security): `playingMs` has no upper bound. Only a hand-edited DB can set a huge value.
- NIT: long clock text.

## How to try it
`npm test`, then `npx playwright test e2e/session-clock.spec.ts`. Start a session and watch the header line under the table info.

## Run metrics
Questions 4 (auto-accepted) · assumptions 8 · review rounds 2 · judge rounds 2 · gate runs 2 · escalations 0 · 34 files, +6037/-30 lines.

## Known limitations and follow-ups
- [trainer] Add a test that pins the SessionClock `ticking` prop (refresh stops when off). Owner: TASK-4.9 follow-up (none existing).
- [trainer] Cap `playingMs` on parse (reject or clamp an absurd value). Only reachable by a hand-edited DB, so this is below the value bar.

## Lessons for the factory (proposals — not applied)
- The spec added a 1 s page timer without checking it against the locked realistic-speed e2e tests, which depend on timer quiet between bot actions. The spec step should list locked tests that are sensitive to timers when a feature adds a recurring one.
- A long-running unit test (SPEC-07) needed an explicit timeout only after CI failed. Heavy tests should be given one when written.
