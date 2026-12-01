---
id: doc-258
title: 'TASK-2.17: See a first-use message on Home before any session has ended'
type: other
created_date: '2026-12-01T06:26:00Z'
updated_date: '2026-12-01T06:26:00Z'
---
# TASK-2.17: See a first-use message on Home before any session has ended

Status: Done · Completed: 2026-11-30 · Epic: TASK-2 — Launch and set up a session · Milestone: m-2 · Requirements: REQ-003 (REQ-003.3) · Branch: doit/TASK-2.17

## What was asked
While no session has ended (the reports store holds no session report), Home shows "No sessions yet — start a new game to begin training." where the Last session panel would be. Once the first session ends, the TASK-2.16 snapshot replaces it. Spec: doit/TASK-2.17/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Auto-accepted (recommended): the message sits in the Last-session panel's slot beside the Main menu, as a card styled like that panel (#1A1D22, 1px #343A43 border, 10px radius, 24px padding). Text only, 15px #A7AEB8, no heading. | yes | Matches the existing panel look; wording is fixed by REQ-003.3. | Edit `.home-first-use` in `src/ui/styles.css`. |
| A-1 | The message shows only when the Home read succeeded and found no stored report value at all. While the read is pending, after a failed read, or when all stored reports are unreadable, Home shows neither message nor panel. | yes | "No sessions yet" would be false when reports exist but can't be read. No flash before a snapshot loads. | Change `isFirstUse` in `src/table/home-snapshot.ts`. |
| A-2 | A session ended with 0 completed hands counts as "no session ended" (no report is stored), so the message stays. | yes | The story defines this as "no stored report". | n/a |
| A-3 | The message is a plain `<p>`: not a live region, heading, link or button, and not in the Tab order. | yes | It is not an announcement. Existing Tab-order and one-button render pins stay valid. | Add `role="status"` or a heading. |
| A-4 | If both a snapshot and `firstUse` are passed to `HomeScreen`, the snapshot wins. | yes | AC#3. App never passes both. | Render both. |

## Clarifications and decisions
Q-1 above (auto-accepted under autopilot). D-2: the card styling follows the Last session panel. No user questions were asked.

## What was built
- `src/table/home-snapshot.ts`: `isFirstUse(latest)`, true only when the reports store held no value (A-1).
- `src/ui/home/HomeScreen.tsx`: optional `firstUse` prop and exported `FIRST_USE_MESSAGE`. It renders `<p class="home-first-use">` after the Main menu when no snapshot is given.
- `src/ui/App.tsx`: the existing Home latest-report read also records `firstUse` and passes it to Home.
- `src/ui/styles.css`: `.home-first-use`.
- `docs/ui/home-snapshot.md`: new "First use" section. The TASK-2.17 "Not yet" bullet is removed.
- Tests: `tests/table/home-first-use.test.ts`, `tests/ui/home-first-use.acceptance.test.tsx`, `e2e/home-first-use.spec.ts`.
- No new dependencies, no store or DB_VERSION change.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | Render: message only when asked and no snapshot | vitest acceptance | Pass | home-first-use.acceptance.test.tsx |
| SPEC-02..04 | Fresh install; paused session keeps message; first session ended shows snapshot | Playwright (Chromium + WebKit) | Pass | e2e/home-first-use.spec.ts |
| SPEC-05 | `isFirstUse` only for empty store | vitest unit | Pass | home-first-use.test.ts |
| SPEC-06 | Earlier Home render tests unchanged | existing vitest set | Pass | 8 files, 11 tests |
| SPEC-07, 08 | Unreadable reports show nothing; fits 1280x720 with default and wide fonts | Playwright | Pass | e2e/home-first-use.spec.ts |
| SPEC-09 | Lint, typecheck, tests, headless boundary | `npm run lint`, `typecheck`, `npm test` | Pass | 466 files and 1897 tests passed (12 files and 69 tests skipped) |

- Judge round 1: PASS 11/11, no failed items, all ACs and DoD proven.
- Gate build-1 ran once.

## Review
Round 1 (code and security): no findings.

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
`npm run dev`, open Home on a fresh profile and the message shows. Play one hand, choose Leave table, and Home shows the snapshot instead. Tests: `npx playwright test e2e/home-first-use.spec.ts`.

## Run metrics
Questions: 0 asked (1 auto-accepted) · assumptions: 4 · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · files changed: 8 (3 new tests).

## Known limitations and follow-ups
None. Reset all data (TASK-12.4) will rely on this state and is already its own task.

## Lessons for the factory (proposals — not applied)
None. The run went through without a send-back.
