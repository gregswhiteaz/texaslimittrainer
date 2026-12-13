---
id: doc-300
title: 'TASK-15.5: Pause the check panel while the Settings overlay is open'
type: other
created_date: '2026-12-13T01:51:00Z'
updated_date: '2026-12-13T01:51:00Z'
---
# TASK-15.5: Pause the check panel while the Settings overlay is open

Status: Done · Completed: 2026-12-12 · Epic: TASK-15 — Fold preflop and get feedback · Milestone: m-4 · Requirements: REQ-103 (103.12, 103.4), REQ-105.1, REQ-102.8 · Branch: doit/TASK-15.5

## What was asked
While Settings is open over the table, the check panel's 1.0 s timer stops with the rest of play. After the overlay closes, the panel stays for the time it had left, then goes. The next hand is still auto-dealt 1.5 s after the result, counting only time outside the overlay. Spec: doit/TASK-15.5/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | If the grade lands while Settings is already open, the panel shows at once with its full 1000 ms paused, and runs for 1000 ms after close. | yes | None of the 1.0 s should pass inside the overlay. Cannot happen in normal play (grade lands a few ms after the fold). | Skip showing a panel that would arrive under the overlay. |
| A-2 | The panel pauses only for Settings, not for a hidden tab or the rebuy/leave prompts. | yes | REQ-103.12 names only Settings. | Pause on the same conditions as `useSessionClock`. |
| A-3 | The ±0.1 s (AC#1) and 1.5 s (AC#2) are checked under Playwright's paused page clock in 50 ms slices. | yes | Deterministic, follows the `settings-overlay.spec.ts` precedent, so not a slow timing check. | Real-time `e2e:slow` check. |
| A-4 | One axe check, with the overlay open over the visible panel (`table:check-panel-settings`). The locked `a11y-sweep.spec.ts` is not edited. | yes | It is the one new screen state. | Drop the axe check. |

## Clarifications and decisions
No questions asked (autopilot). Existing code already pauses the auto-deal for Settings (TASK-12.3), so AC#2 was verified, not changed. No deal hold on the panel (TASK-15.1 D-3 stands).

## What was built
- `src/ui/table/useCheckPanel.ts`: optional `paused` and `now` arguments. On pause it clears the timer and keeps the time left (`holdWait` from `src/table/frozen-wait.ts`). On resume it sets a timer for exactly the remainder. `show()` while paused holds the full 1000 ms.
- `src/ui/table/Table.tsx`: `settingsOpen` is declared before the hook. It calls `useCheckPanel(settingsOpen, options.clockNow)`.
- `docs/ui/review.md`: one paragraph in "Check panel".
- Tests: `tests/ui/check-panel-pause.acceptance.test.tsx` (new, 2 fake-timer tests) and `e2e/check-panel-settings.spec.ts` (new, Chromium and WebKit).
- No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..07 | Panel pause/resume, the remainder, the deal at 1.5 s of outside-overlay time, axe, docs | Vitest acceptance, Playwright journey, gates | PASS (judge round 1, all 7) | judge/verdict-1.json |

- `npm test`: 537 files passed, 12 skipped; 2095 tests passed, 69 skipped. `npm run e2e`: 899 passed, 47 skipped, 0 failed. Format, lint and typecheck are clean.
- Branch CI 49052514635 and Visual 49052514627 are green at dbb68dc2.
- Gate runs 1 and 2 failed only because the builder's own full runs overlapped the gate (coverage-directory lock, then slow tests timing out under CPU load). Run 3 passed.

## Review
Code review round 1: no blocking findings. Security review: skipped.

### Non-blocking review notes (deliberately not fixed)
- NIT, `useCheckPanel.ts:19`: `start()` overwrites `timer.current` without clearing it. Not reachable today, because every path into `start()` has a null timer.

## How to try it
`npx vitest run tests/ui/check-panel-pause.acceptance.test.tsx` and `npm run e2e -- e2e/check-panel-settings.spec.ts`.

## Run metrics
Questions 0 · assumptions 4 · review rounds 1 · judge rounds 1 · gate runs 3 · escalations 0 · changed lines 379.

## Known limitations and follow-ups
- The panel does not pause for a hidden tab or the rebuy/leave prompts (A-2).
- No follow-ups.

## Lessons for the factory (proposals — not applied)
- [infra] The builder's full `npm test` and `npm run e2e` overlapped the gate's `npm test`, which caused two false gate failures. The builder should not run full suites while a gate may be running. This caused real failures (2 wasted gate runs), but it is a process note, not a code fix.
