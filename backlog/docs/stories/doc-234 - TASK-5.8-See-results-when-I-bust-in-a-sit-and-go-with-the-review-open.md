---
id: doc-234
title: 'TASK-5.8: See results when I bust in a sit-and-go with the review open'
type: other
created_date: '2026-11-30T06:53:00Z'
updated_date: '2026-11-30T06:53:00Z'
---
# TASK-5.8: See results when I bust in a sit-and-go with the review open

Status: Done · Completed: 2026-11-29 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-008 (REQ-008.5, .9, .11), REQ-043.10 · Branch: doit/TASK-5.8

## What was asked
When a sit-and-go ends for the user (they are on 0, or hold every chip) while the Hand Review panel is held, the next-hand control under the table should read "See results". Choosing it ends the session and opens the Session Report with the finishing position. Nothing is dealt, and the report does not open until the control is chosen, including after the panel is closed. Before this story such a case left only Leave table as the way out (TASK-5.7 A-4). Spec: doit/TASK-5.8/spec.md.

## Assumptions made without asking — please review
No questions were asked. All are reversible.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | See results ends the session at once through `onLeave(sessionId)`, the same call Leave table makes between hands. App waits for table writes before `endSession`, so the final hand and finishing position are stored first. No extra 1.5 s wait. | yes | The user asked for the result. | Add a delay or a confirmation step in `Table`. |
| A-2 | While grades are still pending (review held, panel not yet shown), See results already shows, as Deal next hand does (TASK-9.10). | yes | Same condition as the existing control. | Show it only once the panel is shown. |
| A-3 | The e2e seeds are targets found by running the engine. Bust: 6 players, hand 30, seat 4 on 4,000, user 60, seat 6 on 4,940. Win: user 8,940, seat 6 on 60. Builder found words [1,1,2,3] (bust, 3rd of 6) and [1,4,2,3] (win, 1st of 6), button 6. | yes | Words can only be found by running the engine and bots. SPEC-04 pins them. | Re-pin words in the Vitest file and the e2e spec. |
| A-4 | Leave table with a held review on a finished sit-and-go still ends the session at once. Home still pauses, and such a record is not offered for Resume. Unchanged, so no new test. | yes | Existing paths, tested by TASK-5.7 and TASK-10.1. | Add tests for them. |
| D-1 | `TableView` gets a separate optional `onSeeResults` prop; the button calls it when `sitAndGoOver(table)`, else `onDealNext`. | yes | Keeps "deal" and "end" apart. | Branch inside `onDealNext`. |
| D-2 | See results reuses `onLeave` → App `leave` → `endSession`. No new screen, hook method or store call. | yes | The hand is done, so there is nothing to fold. | Call the hook's `leave()`. |
| D-3 | After Close the end stays held until See results is chosen. No 1.5 s timed end starts on Close. | yes | ACs 3-4 and REQ-043.10. The timed end (REQ-008.13) is for a sit-and-go ending with no panel held. | Start the timed end on Close. |

## Clarifications and decisions
No questions (Q-n). The autopilot Q&A note records that "See results" is the exact text the ACs specify. D-1 to D-3 are in the table above.

## What was built
- `src/ui/table/Table.tsx`: the `deal-next` button no longer hides on an over sit-and-go. With a held review and a result, it shows and reads "See results" (else "Continue" on a cash bust, else "Deal next hand"). Its click calls `onSeeResults` on an over sit-and-go, else `onDealNext`. `Table` passes `seeResults = () => onLeave(sessionId)`. The same button and ref are kept, so Close still moves focus to it. Markup: `<button type="button" class="deal-next">See results</button>`.
- No change to `src/table/**`, `useTableSession`, App, the review panel, the report or the store. No new CSS.
- `e2e/support/hand-records.ts`: the shared `act` helper now accepts chip amounts (`/^Call \$?\d+$/`). Sit-and-go Call buttons have no $ (TASK-5.3), so `playToResult(..., { play: 'call' })` previously timed out on every sit-and-go test. The new pattern is a strict superset of the old one.
- `tests/ui/sit-and-go-see-results.acceptance.test.tsx` and `e2e/sit-and-go-see-results.spec.ts`: new.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | Bust with held review shows See results only (panel open and closed) | Vitest static render | PASS | Exact button markup, no Deal next hand, no Continue, no dialog |
| SPEC-02 | User wins every chip | Vitest static render | PASS | See results only |
| SPEC-03 | User on 1 chip or more keeps Deal next hand (incl. heads-up) | Vitest static render | PASS | Boundary case |
| SPEC-04 | Pinned e2e seeds open the review and end as expected | Vitest with `playHand` | PASS | Words as in A-3 |
| SPEC-05 | Browser bust: waits for See results, opens "3rd of 6" | Playwright, Chromium and WebKit, axe, same-origin | PASS | Held past `runFor(5000)` |
| SPEC-06 | Close keeps See results on the table and it still opens the report | Playwright | PASS | Focus moves to the button |
| SPEC-07 | Browser win shows See results and "1st of 6" | Playwright | PASS | |
| SPEC-08 | Lint, typecheck, tests, coverage | `npm run lint && npm run typecheck && npm test` | PASS | 421 files, 1758 tests passed, 66 skipped (opt-in slow); coverage thresholds hold |
| SPEC-09 | Golden spots and Playwright still pass | Related locked specs run in build; full suite via gate and CI | PASS | Judge ran the builder spec and the TASK-5.7 spec, 10/10 |
| SPEC-10 | CI, doc, not-applicable DoD | Judge | PASS | |

- Hold proof by mutation: removing the hold (`sitAndGoEndDelay(table, holdNextHand || leaving)` changed to `(table, leaving)`) made the new Playwright spec fail 6/6 (report opened and table gone after `runFor(5000)`). Restored, 6/6 pass.
- Judge round 1: PASS 10/10, all ACs and DoD items checked. The judge played real sit-and-go games (2 players, Rapid, real clock) in Chromium and WebKit. Bust runs ended on '2nd of 2' and win runs on '1st of 2'. Nothing ended for 5 to 6 s. Close kept a focused See results. A double click opened the report once. Home offered no Resume, and all requests stayed on the app's origin. Test integrity check passed with no special-casing.
- Gate: 1 run, PASS. No locked test needed editing; the spec's grep of locked tests found every hit still true.
- TASK-5.7 gap closed: its MINOR finding `hook-hold-of-timed-end-untested` (nothing in Vitest exercises the hold of the timed end while a review is held) is closed by SPEC-05 and SPEC-06 here, proven by the mutation above.

## Review
One round, no blocking findings. Security review: no findings (UI-only change, same session-end path, test regex anchored and linear).

### Non-blocking review notes (deliberately not fixed)
- MINOR `Table.tsx:713`: the `closeReview` comment still says only "Deal next hand (Continue on a bust)" is on screen while the review is held. It does not mention See results. Judge J-1-01 is the same item.
- NIT `Table.tsx:554,556`: `sitAndGoOver(table)` is computed twice in the same button.

## How to try it
- `npm test`, and `npx playwright test e2e/sit-and-go-see-results.spec.ts`.
- By hand: New game, Sit-and-go, 2 players, Rapid. Check or call until the sit-and-go ends in a hand where you acted. The control under the table reads See results; choose it to see the finishing position.

## Run metrics
Questions 0 · assumptions logged 7 (A-1 to A-4, D-1 to D-3) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · sendbacks 0 · changed lines 307 across 4 files.

## Known limitations and follow-ups
- [trainer] TASK-5.4 (rising levels) will change the hand-30 seeds used here and in TASK-5.7 (limits depend on hand number). TASK-5.4 owns re-pinning those words and stacks.
- Out of scope, owned elsewhere: Leave table in a running sit-and-go (TASK-5.11), Home snapshot position (TASK-5.9).

### Not tracked
- MINOR: stale `closeReview` comment at Table.tsx:713 (J-1-01). Comment only, no behaviour.
- NIT: `sitAndGoOver(table)` computed twice.

## Lessons for the factory (proposals — not applied)
- The shared e2e `act` helper could not click sit-and-go Call buttons at all, so `playToResult(..., { play: 'call' })` had never worked for sit-and-go. A spec step that lists helper assumptions for a new game type (button labels) would have caught it earlier. Minor; found and fixed in build.
