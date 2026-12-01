---
id: doc-232
title: >-
  TASK-5.7: Finish a sit-and-go by busting or winning all the chips and see my
  finishing position
type: other
created_date: '2026-11-30T04:53:00Z'
updated_date: '2026-11-30T04:53:00Z'
---
# TASK-5.7: Finish a sit-and-go by busting or winning all the chips and see my finishing position

Status: Done · Completed: 2026-11-29 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-008.5, REQ-008.6, REQ-008.13 · Branch: doit/TASK-5.7

## What was asked
When a sit-and-go ends (the user busts, or wins every chip), no further hand is dealt, no Rebuy or add-chips control is offered, and 1.5 s after the result is shown (Hand Review panel closed) the Session Report opens with the finishing position ("3rd of 6", "2nd of 2", "1st of 9"). The session record keeps the finishing position and the starting player count. No screen shows a prize or money amount. An ended sit-and-go is never offered for Resume. A bot busting in the same hand as the user is not counted ahead of the user (4 players, user and one bot bust together: 3rd). Spec: doit/TASK-5.7/spec.md.

## Assumptions made without asking — please review
No question was asked (Spec Detective found nothing beyond these). All are reversible.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Starting player count" is `config.players`, already stored in the session record and copied to the report. No new field. | yes | A sit-and-go never adds or removes seats. | Add `startingPlayers` to the record (format change). |
| A-2 | The finishing position is written by `sessionRecord` whenever its table is an over sit-and-go, in practice the final hand write. | yes | One write point; record and hand are already written together. | Write it in `endSession`. |
| A-3 | `findPausedSession` skips an unended record that has `finishingPosition`. Pressing Home (or closing the tab) inside the 1.5 s window leaves the session unended, with no report but with its finishing position, and Resume is not offered. | yes | AC#8 forbids Resume of a finished sit-and-go; a pure filter is the smallest change. | End the session on the next Home read. |
| A-4 | With the review panel open, the end timer does not run. Leave table is the interim exit until TASK-5.8, and the report it opens shows the position. | yes | AC#1 and AC#7 are scoped to "panel not open"; TASK-5.8 owns the panel case. | Pull See results forward. |
| A-5 | If the final hand's write fails, the session still ends after the delay (as Leave table does); the report then has no position. | yes | Matches existing leave semantics; error already logged. | Stay on the table with Leave table as the only way on. |
| A-6 | AC#6 "no prize or money amount" is checked on the Session Report only. Table chip formatting belongs to TASK-5.3. | yes | The result is only shown on the report. | Also assert the table (blocked on TASK-5.3). |
| A-7 | The 1.5 s counts from the render where the hand is done (same start as the next-hand delay). The report opens once the delay has passed and the final write has settled, whichever is later. | yes | Same rule as the next deal (REQ-024.3). | Count from the write completing. |

## Clarifications and decisions
- Questions asked: none (autopilot).
- D-build-1 (accepted by the orchestrator): the spec says the report text contains no `$`, but the existing stat label "W$SD" is on the report and the spec forbids changing the report screen. The test therefore asserts no `$` in the header line and the Result list, plus no money amount (`/\$\s?\d/`) and no "prize" anywhere on the report. This matches AC#6 and A-6.

## What was built
- `src/table/session.ts`: new pure `sitAndGoFinishingPosition` (user's position once the sit-and-go is over; bots busting in the same hand are not counted ahead of the user) and `sitAndGoEndDelay` (1,500 ms after a done hand that ended the sit-and-go, unless held; never together with the next-hand delay).
- `src/table/session-record.ts`: `sessionRecord` writes `finishingPosition` when the sit-and-go is over; `findPausedSession` skips records that have it (A-3).
- `src/ui/table/useTableSession.ts`: the timed end. When `sitAndGoEndDelay` is not null it calls `onLeft` once after the delay and the final write settle, sharing the `notify` guard with Leave table.
- `tests/support/table-scenarios.ts`: `finishedWith(dealt, stacks)` helper.
- Tests: `tests/table/sit-and-go-finish.acceptance.test.ts` (SPEC-01..06), `tests/table/sit-and-go-finish.test.ts` (SPEC-07, 08), `e2e/sit-and-go-finish.spec.ts` (SPEC-09, 10; Chromium and WebKit, axe). Pinned e2e replay words (6-player bust `[1, 1, 2, 3]`, 9-player win `[3, 1, 2, 3]`) are in the spec header.
- No new dependencies. No change to src/advice, src/bots or tests/golden. 436 changed lines (gate count).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, AC#6 | acceptance: bust with 2 bots holding chips stores position 3 and reports "3rd of 6" | pass | Judge round 1 |
| SPEC-02 | AC#2 | acceptance: bot busting with the user is not counted | pass | Judge round 1 |
| SPEC-03 | AC#3 | acceptance: heads-up bust is "2nd of 2" | pass | Judge round 1 |
| SPEC-04 | AC#4 | acceptance: 9 players, win all chips, "1st of 9", nothing more dealt | pass | Judge round 1 |
| SPEC-05 | AC#5, AC#7 | acceptance: no rebuy; ends 1,500 ms after the result unless held | pass | Judge round 1 |
| SPEC-06 | AC#6, AC#8 | acceptance: finished record is never the paused session | pass | Judge round 1 |
| SPEC-07, 08 | AC#1, 4, 7 | unit: position null unless over; end and next-hand delays never both apply | pass | Judge round 1 |
| SPEC-09, 10 | AC#1, 4, 5, 6, 7, 8, DoD#7, 8 | e2e in Chromium and WebKit with axe | pass | 4/4 |
| SPEC-11 | DoD#2, 4, 5 | `npm run lint && npm run typecheck && npm test` | pass | 418 files passed, 11 skipped; 1,747 tests passed, 66 skipped |
| SPEC-12 | DoD#1, 3, 6 | golden suite, 10,000-hand sng playtest, full Playwright | pass | golden 300/300; 0 invariant violations; Playwright 591 passed, 21 skipped |
| SPEC-13 | DoD#9-12 | CI, doc, scope check | pass | Judge round 1 |

- Judge round 1: PASS, 13 of 13 items, no sendbacks. Beyond the tests, the judge drove the built app in Chromium and WebKit (2-player sit-and-go to a bust): no report at 1,300 ms, report at 1,600 ms with "2nd of 2", stored session had `finishingPosition` 2 and `endedAt`, no Resume on Home (also after a reload). On a real clock the report appeared 1,478 to 1,526 ms after "Hand over". The judge's browser check also showed the hold works with the review panel open.
- Gate run 1: PASS.

## Review
One review round (code and security): no blocking findings. Security found no reachable vulnerability (`finishingPosition` is already validated by `parseSessionRecord`).

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/ui/table/useTableSession.ts:hook-hold-of-timed-end-untested`: no hook-level test that the end is held while the review panel is open (changing `holdNextHand || leaving` to `leaving` would pass every TASK-5.7 test). The code is correct. Owned by TASK-5.8 AC#3.
- NIT `end-timer-restarts-on-speed-change`: the end timer restarts if the bot speed changes during the 1.5 s window. See Not tracked.

## How to try it
- `npm test -- tests/table/sit-and-go-finish`
- `npx playwright test e2e/sit-and-go-finish.spec.ts`
- By hand: `npm run dev`, New game, Sit-and-go, 2 players, play until you bust; after 1.5 s the Session Report shows "2nd of 2".

## Run metrics
Questions 0 · assumptions logged 7 (plus 1 build deviation) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 436.

## Known limitations and follow-ups
- A-3 checked: a session left unended by pressing Home inside the 1.5 s window is not lost from Statistics. The Statistics data (`trendData` in `src/storage/hand-store.ts`) reads every valid session record's `finishingPosition` and every hand, with no `endedAt` filter, so its sit-and-go finish and hands still count. What it lacks is a Session Report, and Resume is not offered. This is not a user-visible loss.
- Scope concern, owned by TASK-5.8: the common real bust, where the user made decisions in the final hand, has no automatic report until TASK-5.8 (review panel open). Leave table is the interim route, and the report it opens shows the position.
- Scope concern, owned by TASK-5.3: table chips may still show `$` in a sit-and-go; this story only checks the report (A-6).
- Owned by TASK-5.8 AC#3: hook-level test that the end is held while the review panel is open.

### Not tracked (infra, below the value bar)
- NIT `end-timer-restarts-on-speed-change`: changing bot speed during the 1.5 s window restarts the timer, so the report can open slightly later. Cosmetic.

## Lessons for the factory (proposals — not applied)
- The spec said "no `$`" for the report while the report already carries the "W$SD" label. A spec check against the existing screen text (grep the literal) would have caught it before build and avoided the D-build-1 deviation.
