---
id: doc-231
title: 'TASK-5.2: Leave a busted bot''s seat empty for the rest of the sit-and-go'
type: other
created_date: '2026-11-30T04:03:00Z'
updated_date: '2026-11-30T04:03:00Z'
---
# TASK-5.2: Leave a busted bot's seat empty for the rest of the sit-and-go

Status: Done · Completed: 2026-11-29 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-008, REQ-047 (REQ-008.4, REQ-047.6) · Branch: doit/TASK-5.2

## What was asked
In a sit-and-go, a bot that ends a hand on 0 chips now leaves. Its seat stays empty for the rest of the session. The next hands are dealt only to seats with chips, and the button and blinds skip empty seats. The Table draws an empty seat with no name, style, stack or card back. Hand records list only dealt-in seats, so leak position groups and review count only those. A stored sit-and-go with an empty seat can be resumed. The interim TASK-3.21 `'stopped'` step is removed. Spec: doit/TASK-5.2/spec.md.

## Assumptions made without asking — please review
All of Q-1 to Q-5 were auto-accepted (recommended option taken) and are listed for your review. A-1 to A-8 come from the spec.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | An empty seat keeps its place in the ring as a faint dashed outline with no visible text and a screen-reader-only "Empty seat". | yes | Other seats must not jump when a bot busts. | Re-space the ring over live seats, or show visible "Empty" text. |
| Q-2 | A sit-and-go session record may hold stack 0 for a seat, with no new field. A cash bot on 0 is still rejected. | yes | Smallest widening of the stored format. Older records stay valid. | Add an `empty` flag to the record seat. |
| Q-3 | New `'over'` step and `sitAndGoOver()` replace `'stopped'`. They apply when the user is on 0 or fewer than 2 seats have chips. No more hands are dealt, the last result stays, there is no "Deal next hand" button, and Leave table is the way out. | yes | REQ-008.5 forbids playing on after the user busts. TASK-5.7 finishes this properly. | Pull TASK-5.7 forward. |
| Q-4 | Edit locked tests that pinned `'stopped'`: `tests/table/short-stack.acceptance.test.ts` (TASK-3.21), `tests/table/rebuy.acceptance.test.ts` (TASK-3.11) and a type in `tests/table/session.acceptance.test.ts`. | no (done) | AC#7 forces it. No assertion was dropped. | n/a |
| Q-5 | Raised during the build. Edit TASK-9.2's locked `tests/ui/bust-continue.acceptance.test.tsx`. Its sit-and-go case expected "Deal next hand" after the user busts. It was re-pinned to a bot-only bust (`[0, 1979, 1500, 1500, 1500, 2521]`). Still 3 cases, 2 checks each. | no (done) | SPEC-07 and D-2 remove that dead button. | n/a |
| A-1 | An empty seat stays in `TableState.seats`, `stacks` (0), `botIds` and `config.seats`. "Empty" is derived. | yes | The record check needs seats to match the config. | Remove the seat and change the record shape check. |
| A-2 | `SeatView.empty?: true` is optional and present only when empty. All other fields are blanked. | yes | Existing `toEqual` checks on `SeatView` stay valid. | Make it a required boolean (edits locked UI tests). |
| A-3 | Slots are counted over every config seat. The user's position is named over seats dealt in (null when fewer than 2 are left or the button is not among them). | yes | `seatSlot` would otherwise throw for an empty seat. | Re-space the ring. |
| A-4 | In a sit-and-go, `nextHand` moves the button with `nextButton` when 2 or more seats have chips, else keeps it. | yes | `handWrite` calls `nextHand` after the last hand, so it must not throw. | Throw on fewer than 2 live seats (breaks the final write). |
| A-5 | `completedHand(table).seats` lists only dealt-in seats. | yes | `HandRecord.seats` is documented as "Dealt-in seats". | Keep all seats with a flag and filter in readers. |
| A-6 | AC#5's literal 10,000-hand run is in the opt-in slow group (`TLH_SLOW_TESTS=1`). Every push runs 1,000 hands. "Ends with all chips" is checked on the heads-up seed-42 run. | yes | Standing slow-tests rule. The 6-max seed-42 run never finishes a sit-and-go at level 1. | Pick a 6-max seed that finishes. |
| A-7 | `userObservedSnapshot` keeps entries for busted bots. | yes | Advice reads only live opponents, so no effect. | Filter empty seats. |
| A-8 | `sitAndGoEmptySeat` applies to bot seats only. The user's seat is never empty and still shows "You" and 0. | yes | REQ-008.5 (user bust) is TASK-5.7. | Draw the user's seat empty too. |

## Clarifications and decisions
Q-1 to Q-5 are in the table above (all auto-accepted). Decisions from the spec: D-1 gate bot replacement on `config.gameType === 'cash'` and do not duplicate seating. D-2 `'over'` replaces `'stopped'`. D-3 stack 0 allowed in a sit-and-go record. D-4 empty-seat look. D-5 locked-test edits.

## What was built
- `src/table/session.ts`
  - New `sitAndGoEmptySeat(table, seat)` and `sitAndGoOver(table)`.
  - `NextStep` swaps `'stopped'` for `'over'`. `sitAndGoStopped` is removed.
  - `dealHand` deals only seats with chips in a sit-and-go. It throws "The sit-and-go is over" when over.
  - `nextHand` maps over `table.stacks` so an empty seat keeps its 0. It moves the button with `nextButton`.
  - `completedHand.seats` lists only dealt-in seats. `nextHandDelay` uses `sitAndGoOver`.
- `src/table/session-record.ts`: `parseSessionRecord` accepts stack 0 for any sit-and-go seat.
- `src/table/table-view.ts`: `SeatView.empty?: true`, slots over every config seat, position over seats in play.
- `src/ui/table/Table.tsx`, `src/ui/styles.css`: `.seat-empty` dashed outline with hidden "Empty seat". No "Deal next hand" while over.
- `src/ui/table/useTableSession.ts`: `dealAfterDone` uses `sitAndGoOver`.
- `package.json`: the new playtest file added to `test:slow`.
- Test support: `tests/support/table-scenarios.ts` (`sitAndGoFinished`, `SIT_AND_GO_EMPTY_SEAT`), `e2e/support/table-scenes.tsx` and `e2e/support/table-harness-bundle.ts` (new scene).
- No new dependencies. Cash games are unchanged: a busted cash bot is still replaced.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01, 02, 04, 07, 08, 09 | Bot bust leaves, two busts, button skip, play on, resumable record, cash unchanged | `tests/table/sit-and-go-empty-seats.acceptance.test.ts` | Pass | judge round 1 |
| SPEC-03 | Empty seat drawn blank | `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx` | Pass | judge round 1 |
| SPEC-05 | No bot seated after hand 1; ends on all chips (AC#5) | `tests/playtest/sit-and-go-empty-seats.acceptance.test.ts`; CLI `npm run playtest -- --game sng --size 6 --hands 10000 --seed 42` | Pass | exit 0, "Invariant violations: 0" |
| SPEC-06 | Leak positions skip empty seats | `tests/stats/sit-and-go-leak-position.acceptance.test.ts` | Pass | judge round 1 |
| SPEC-10, 11 | Final hand writes, slots and positions | `tests/table/sit-and-go-empty-seats.test.ts` | Pass | includes the nextHand-with-empty-seats test added in review r1 |
| SPEC-12 | Browser resume with an empty seat, no error | `e2e/sit-and-go-empty-seat.spec.ts` | Pass | Chromium and WebKit |
| SPEC-13, 14, 15 | Lint, types, coverage, golden spots, earlier tests | `npm test`, `npm run typecheck`, `npm run lint`, full Playwright | Pass | `npm test` 1739 passed, 66 skipped (416 files); Playwright 587 passed, 21 skipped; golden 300 passed |

- Judge round 1: PASS, 15/15 items, all ACs and DoD items checked. The judge also played a preview build in both browsers: the bust seat went blank, one dealer chip never landed on it, and Resume after reload worked.
- Gates: 4 runs. build-1 passed, fix-2 failed only because two vitest runs overlapped (coverage directory lock), fix-3 and fix-4 passed.

## Review
- Round 1 MAJOR `src/table/session.ts:nexthand-carry-empty-seat-untested`: the key `nextHand` change was never exercised, because every test started from a hand with all seats dealt in. Fixed in round 2 with a new test in `tests/table/sit-and-go-empty-seats.test.ts` that plays a hand with 3 empty seats, calls `nextHand`, and checks all seats are carried, empty seats stay 0, and both hands round-trip through `parseSessionRecord`. It was shown to fail against the old code.
- Round 2: no blocking findings.
- Build block: the locked TASK-9.2 test contradicted SPEC-07. Resolved by Q-5 (see above).

### Non-blocking review notes (deliberately not fixed)
- MINOR `tests/table/short-stack.acceptance.test.ts:weak-not-ended-dealafterdone`: `dealAfterDone(done) === done` being false only proves a new object came back, not that a hand was dealt.
- NIT `src/table/session.ts:completedhand-double-lookup`: `completedHand` filters with `hand.players.some` and then looks each seat up again with `dealtIn`.
- Security MINOR `src/table/session-record.ts:sng-button-on-empty-seat-accepted` (judge J-1-02): a hand-edited record with the button on an empty seat parses, then throws "Button must be a dealt-in seat" when dealt.
- Judge J-1-01 (LOW): story doc not yet published at judge time. It is published in this step.

## How to try it
- `npm test`
- `npx playwright test e2e/sit-and-go-empty-seat.spec.ts`
- `npm run playtest -- --game sng --size 6 --hands 1000 --seed 42`
- Slow: `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/sit-and-go-empty-seats.acceptance.test.ts`

## Run metrics
Questions 5 (Q-1 to Q-5, all auto-accepted) · assumptions 8 (A-1 to A-8) · review rounds 2 · judge rounds 1 · gate runs 4 (1 failed from overlapping runs) · escalations 0 · sendbacks 0 · changed lines 825 (budget 760) · changed files 21 (budget 17). The build overshot the budget by 4 files and about 65 lines. `e2e/support/table-harness-bundle.ts` was outside the spec but needed for `openTableScene`.

## Known limitations and follow-ups
- [trainer] SC-2: an ended sit-and-go is still offered for Resume. Added as TASK-5.7 AC#8.
- [trainer] SC-3: the header still says "6 players" after busts. Owned by TASK-5.5 (sit-and-go header).
- [trainer] SC-1: AC#5's "ends with all 9,000 chips" at 6-max only becomes a real check once TASK-5.4 adds rising levels. The heads-up run covers it until then. Covered by TASK-5.4.
- `'over'` only stops dealing. Finishing position and the Session Report are TASK-5.7 and TASK-5.8.

### Not tracked (below the value bar)
- Security MINOR `sng-button-on-empty-seat-accepted`: only reachable through corrupted or hand-edited IndexedDB, and the app never writes it.
- MINOR `weak-not-ended-dealafterdone` (short-stack.acceptance:199) and NIT `completedhand-double-lookup`.

## Lessons for the factory (proposals — not applied)
- The spec should have listed `tests/ui/bust-continue.acceptance.test.tsx` among the locked tests that SPEC-07 contradicts. A grep of locked tests for the removed behaviour (a "Deal next hand" case in a sit-and-go) during spec would have avoided the build block and the Q-5 round trip.
- The scope budget (17 files) missed `e2e/support/table-harness-bundle.ts` and the extra locked-test edits. Spec scope counting should include scene-type unions and locked-test edits.
- Gate fix-2 failed because the builder's background `npm test` ran at the same time as the gate (coverage lock). The fix-agent instructions should say not to run vitest while a gate is running.
- The round-1 MAJOR (untested `nextHand` carry) could have been caught in spec by requiring a test that starts from a hand that already has an empty seat whenever state is carried across hands.
