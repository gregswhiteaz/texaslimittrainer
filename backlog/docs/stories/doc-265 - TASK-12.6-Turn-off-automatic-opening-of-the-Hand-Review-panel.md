---
id: doc-265
title: 'TASK-12.6: Turn off automatic opening of the Hand Review panel'
type: other
created_date: '2026-12-01T18:12:00Z'
updated_date: '2026-12-01T18:12:00Z'
---
# TASK-12.6: Turn off automatic opening of the Hand Review panel

Status: Done · Completed: 2026-12-01 · Epic: TASK-12 — Tune the trainer · Milestone: m-2 · Requirements: REQ-050 (050.2, 050.5) · Branch: doit/TASK-12.6

## What was asked
As a learner, I want to stop the Hand Review panel opening after every hand, so I can play back to back and review only when I choose. Settings gets a checkbox "Open the hand review panel after every hand" (default on). When off, a reviewed hand shows the grade summary badge (TASK-9.7) instead of the panel. The value is saved at once and kept across launches. A change made in the Table's Settings overlay applies from the next hand end. AC#5 closes a TASK-9.7 race: a badge click landing as the next hand is dealt must not leave an earlier hand's review held or stall the next hand. Spec: doit/TASK-12.6/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | While settings are still loading at launch, the Table gets `autoOpenReview = true` (the default), as for `showOpponentStyles`. | yes | Same rule as the other setting. The read settles within milliseconds. | Hold the first hand's review mode until settings load. |
| A-2 | The setting is read only at hand end. A change never closes or opens a panel, and never removes a badge already shown. | yes | Task text: "applies from the next hand end". Matches TASK-9.7 A-1. | Close or open the current hand's panel at once. |
| A-3 | AC#5 is proven with pure acceptance tests of `scopeToHand` / `reviewFromBadge` plus the existing badge-click e2e. The race is not reproduced in a browser. | yes | The click must land between the deal's `setTable` and React's render. Playwright's clock cannot place it there reliably. | Add a happy-dom Table test with a fake worker and store. |
| A-4 | The checkbox reuses `.settings-toggle`. No new CSS. | yes | Same look as the styles toggle and the storyboard. | A Play-specific style. |

## Clarifications and decisions
- Q-1 (auto-accepted, recommended): approve three edits to locked tests for the new Play checkbox (see D-5).
- Q-2 (auto-accepted, recommended, raised by the builder's blocked-1): the locked TASK-12.3 test `tests/ui/settings-overlay.acceptance.test.tsx` pinned the loading overlay's input count at 3. The new real input makes it 4. Line 163 was re-pinned `toHaveLength(3)` to `toHaveLength(4)`, nothing else. **Recorded deviation from the spec:** SPEC-10's `git diff --quiet` list included this file, so that command as written exits 1 (judge J-1-02). The file also made the change set 13 files against a budget of 12.
- D-1: native checkbox labelled exactly `Open the hand review panel after every hand`, in Play after the Default speed fieldset (copy and place from task and storyboard).
- D-2: `withAutoOpenReview(settings, value)` follows `withOpponentStyles`. A change while loading produces no record.
- D-3: App passes `autoOpenReview={(settings ?? DEFAULT_SETTINGS).autoOpenReview}` through `TableScreen` to `Table`. Table's existing ref and hand-end read are unchanged.
- D-4: Table's render-time hand-number block now calls the pure `scopeToHand`, which drops both the badge and any held review belonging to an earlier hand number. `openReview` uses the pure `reviewFromBadge`. `badgeHandNumber` was renamed `shownHandNumber`. The task's suggested `r.hand.handNumber` does not exist (`CompletedHand` has no hand number), so the shown hand number is used instead.
- D-5 (locked-test edits, approved via Q-1, no assertion removed):
  1. `e2e/settings.spec.ts` (TASK-12.1): control list and Tab order include the new checkbox.
  2. `tests/ui/settings-events.acceptance.test.tsx` (TASK-12.5): the two checkbox selectors are scoped to the Display section.
  3. `tests/ui/opponent-styles.acceptance.test.tsx` (TASK-12.2): "exactly one checkbox" becomes "exactly one checkbox within the Display section". The whole-page toggle-on count of 1 is kept.

## What was built
- `src/ui/settings/SettingsScreen.tsx`: `withAutoOpenReview` and the Play checkbox. The Table's Settings overlay shows it too, because both use `SettingsContent`.
- `src/ui/App.tsx`, `src/ui/table/TableScreen.tsx`: pass `autoOpenReview` from settings to `Table`.
- `src/ui/table/Table.tsx`: exports `BadgeState`, `HandScoped`, `scopeToHand`, `reviewFromBadge`. The render-time block drops a held review as well as the badge.
- Tests: `tests/ui/auto-open-review.acceptance.test.tsx` (SPEC-01, 02), `tests/ui/review-hand-scope.acceptance.test.ts` (SPEC-07), `e2e/auto-open-review.spec.ts` (SPEC-03 to 06, 08, 11).
- Docs: `docs/ui/navigation.md`, `docs/ui/review.md`.
- No storage change: `autoOpenReview` was already in the settings record, defaults and `parseSettings`. No DB version bump, no new dependency.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | vitest: exact markup, order, loading state, overlay | PASS | auto-open-review test 1 |
| SPEC-02 | AC#1, 3 | vitest: merged record sent both ways, none while loading | PASS | auto-open-review test 2 |
| SPEC-03 | AC#1, DoD 7, 8 | e2e: fresh install on, 44 px, axe, same-origin | PASS | Chromium + WebKit |
| SPEC-04 | AC#2 | e2e: off gives badge, no panel, next hand not held | PASS | Chromium + WebKit |
| SPEC-05 | AC#3 | e2e: off survives reload, stored record false | PASS | Chromium + WebKit |
| SPEC-06 | AC#4 | e2e: overlay change applies at hand end, A-2 both directions | PASS | Chromium + WebKit |
| SPEC-07 | AC#5 | vitest: `scopeToHand` / `reviewFromBadge` boundaries | PASS | review-hand-scope test |
| SPEC-08 | default on | e2e: panel opens and holds the deal | PASS | Chromium + WebKit |
| SPEC-09 | regression | locked review-badge, settings, overlay, default-speed, opponent-styles, realistic-pace, speed-choice, table-speed | PASS | 84 passed, 2 skipped (opt-in SLOW) |
| SPEC-10 | DoD 2, 4, 10 | lint, typecheck, `npm test`, CI | PASS | see below |
| SPEC-11 | DoD 8, 9 | same-origin requests, no new screen or dialog | PASS | SPEC-03 e2e |
| SPEC-12 | DoD 11 | docs updated and story doc published | PASS | navigation.md:39, review.md:85 |

- `npm test`: 483 files passed (12 skipped), 1937 tests passed (69 skipped), coverage thresholds held. Lint and typecheck clean. Full `npx playwright test` alone: 731 passed, 33 skipped. Branch CI and Visual green on head d34c9368.
- Judge round 1: PASS on all 12 items, test integrity clean, no holdout failures. A browser attempt to land a badge click inside the race window was inconclusive, as A-3 expects.
- Gate run fix-2 failed only on CPU-bound timeouts because it overlapped the builder's own full Playwright run. `npm test` passed when run alone.
- Judge findings (LOW, non-blocking):
  - J-1-01: no story doc yet at judge time. This document closes it.
  - J-1-02: the SPEC-10 literal command still lists the Q-2 file and exits 1. The exclusion is recorded in qa.md, changes.md and above.

## Review
Round 1: code review and security review both clean (no BLOCKER or MAJOR). Security: the only new input is a boolean from a native checkbox, stored through the existing validated `writeSettings` / `parseSettings` path.

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/ui/table/Table.tsx:886`: no test exercises Table's render-time block itself. Deleting `setReview(next.review);` (the actual AC#5 fix in Table) leaves every test green, because SPEC-07 checks only the pure helpers. Accepted under A-3 (a happy-dom Table fixture was judged too large).
- NIT `tests/ui/review-hand-scope.acceptance.test.ts:37,41`: `expect(next.review !== null).toBe(false)` repeats the `toEqual` above it. Kept as documentation of the hold condition.

## How to try it
- `npm run dev`, open Settings from Home or the table's gear, and toggle "Open the hand review panel after every hand".
- `npx vitest run tests/ui/auto-open-review.acceptance.test.tsx tests/ui/review-hand-scope.acceptance.test.ts`
- `npx playwright test e2e/auto-open-review.spec.ts`

## Run metrics
Questions asked: 0 to the user (2 auto-accepted: Q-1, Q-2) · assumptions logged: 4 in the spec (state.json counter reads 0) · review rounds: 1 · judge rounds: 1 (PASS) · gate runs: 5 · escalations: 0 · one blocked build resumed via a fix brief · changed lines (src, tests, e2e, docs): see `git diff --stat 07a282c0..HEAD`; 13 files against a budget of 12.

## Known limitations and follow-ups
Trackable:
- [trainer] Add a happy-dom Table test: set a review, change the hand number, assert the review is dropped and the next hand is not held. This pins the one line (`setReview(next.review)`) that currently has no test. Owner: none found. The suggested home is a Table test-harness task if one exists.

Not tracked (below the value bar):
- NIT redundant boolean asserts in review-hand-scope test (documentation only).
- [infra] Gate fix-2 CPU timeouts from overlapping with a full Playwright run: a self-inflicted overlap, not a product failure, and it did not recur.
- [infra] The SPEC-10 literal command exits 1 because of the approved Q-2 file. This is a spec wording slip, not a code defect.
- The setting does not change a panel or badge already showing (by design, A-2).

## Lessons for the factory (proposals — not applied)
- When the spec's locked-test sweep (§3 table) lists "unaffected" tests, have the spec author also grep for count assertions (`toHaveLength`, input counts) on shared components. The sweep missed the overlay's input count of 3, which blocked the first build and cost a round trip (Q-2).
- The builder should not start a full Playwright run while a gate run is in flight. The overlap caused the fix-2 gate failure.
- Spec verification commands that use `git diff --quiet` over a locked-file list should be regenerated when a deviation is approved, so the literal command stays valid for the judge.
