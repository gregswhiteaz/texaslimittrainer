---
id: doc-301
title: 'TASK-15.6: Make advanceToHand Deal next hand click opt-in'
type: other
created_date: '2026-12-13T04:34:00Z'
updated_date: '2026-12-13T04:34:00Z'
---
# TASK-15.6: Make advanceToHand's Deal next hand click opt-in

Status: Done · Completed: 2026-12-12 · Epic: TASK-15 · Milestone: m-4 · Requirements: REQ-104 (indirect, via TASK-15.2) · Branch: doit/TASK-15.6

## What was asked
TASK-15.2 made the shared e2e helper `advanceToHand` click "Deal next hand" whenever it appeared. That silently passed any journey where the next hand was wrongly held (judge finding J-1-01). This story makes the click opt-in. By default the helper now fails fast when the next hand is held. Only journeys that really fold through a held hand pass `{ dealNext: true }`. No assertion is removed. Spec: doit/TASK-15.6/spec.md. Test-only change, with no `src/` edit.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | 4th param of `advanceToHand` is `number \| { maxSlices?, dealNext? }`; a number still means `maxSlices`. | yes | Existing numeric callers stay unedited. | Make the param options-only and edit the 7 numeric call sites. |
| A-2 | Without opt-in the helper throws at once when "Deal next hand" is visible ("…held for Deal next hand before hand N…"). | yes | The button only renders during a hold, so the message names the cause. | Never click and let the 400-slice timeout fire. |
| A-3 | `failHand` in save-failed gets an optional `{ dealNext }`; only the hand-9 journey passes true. | yes | The other journeys never reach held hand 5. | Opt in inside `failHand` for all callers. |
| A-4 | The helper self-test is Chromium-only, in new `e2e/advance-to-hand.spec.ts`. | yes | It tests the helper, not the browser. | Run it in both browsers. |
| A-5 | Only the three planned files need the opt-in. | yes | Based on TASK-15.2's earlier failing run. The full e2e gate was the check. | Opt in any other caller the same way. |

## Clarifications and decisions
- Q-1 (auto-accepted, recommended): unlock three locked specs and add only the option argument: save-failed (TASK-13.3), session-kill (TASK-3.10), hand-records-kill (TASK-3.9).
- blocked-1 (auto-accepted, recommended): mid-build, the full e2e run failed at the locked `e2e/observed-resume.spec.ts:258` (TASK-8.6), because the strict helper threw before its local slice could click. It was unlocked and given a one-line `{ dealNext: true }`. This is a recorded deviation: 6 files against the 5 specced.
- D-2: the self-test is a real e2e spec (held hand 5 under pinned replay words), not a unit test with a mocked `Page`.

## What was built
- `e2e/support/hand-records.ts`: `advanceToHand` takes the options object and throws when "Deal next hand" is visible unless `dealNext: true`.
- `e2e/save-failed.spec.ts`: `failHand` forwards an optional `{ dealNext }`. Only the hand-9 journey opts in.
- `e2e/session-kill.spec.ts` (2 calls), `e2e/hand-records-kill.spec.ts` (1 call), `e2e/observed-resume.spec.ts:258`: `{ dealNext: true }` added.
- `e2e/advance-to-hand.spec.ts` (new): Chromium-only self-test.

## How it was verified
| SPEC item | Covers | Verification | Result |
|---|---|---|---|
| SPEC-01, 02 | Default throws on a held hand 5 and leaves it unclicked; opt-in reaches Hand #6 | `e2e/advance-to-hand.spec.ts` | pass |
| SPEC-03 | Hand-9 journey passes with the opt-in | `e2e/save-failed.spec.ts` | pass |
| SPEC-04 | Both kill specs pass | `npm run e2e:slow -- --project=chromium -g killed` | 2 passed |
| SPEC-05 | Strict default everywhere else | `npm run e2e` | 900 passed, 48 skipped, 0 failed |
| SPEC-06 | No assertion removed | diff grep | none found |
| SPEC-07 | Lint and typecheck | `npm run lint && npm run typecheck` | clean |

- Judge round 1: PASS on all 7 items. There were no failed items and no escalations. Gate runs: 6.
- `npm test` showed 2 to 8 vitest timeouts in unrelated playtest, engine-perf, storage and UI tests. Load average was 36 to 55 and another session was running vitest in the repo. The story was parked once, then resumed under normal load, when the gate passed.
- Branch CI run 49065216921 had one WebKit flake at `e2e/table-motion.spec.ts:190`, outside this change. A single re-run passed.

## Review
Code review had no blocking findings. Security review was skipped because the change is test-only.

### Non-blocking review notes (deliberately not fixed)
- NIT, `e2e/save-failed.spec.ts:65`: `failHand` forwards `dealNext` to every hand, not just held hand 5. This matches A-3.

## How to try it
`npx playwright test e2e/advance-to-hand.spec.ts e2e/save-failed.spec.ts`, then `npm run e2e:slow -- --project=chromium -g killed`.

## Run metrics
Questions 1 (plus 1 blocked) · assumptions logged 5 · review rounds 1 · judge rounds 1 · gate runs 6 · escalations 0 · files changed 6 (e2e only).

## Known limitations and follow-ups
None. This story is labelled follow-up, so it gets no new follow-ups.

Not tracked (infra, below the value bar): `e2e/table-motion.spec.ts:190` WebKit flake on branch CI. It passed on one re-run and sits outside this change.

## Lessons for the factory (proposals — not applied)
- The spec's caller survey (A-5) missed `observed-resume.spec.ts:258`. Before the build, the spec stage should run the full e2e suite against a stub of the changed helper. That would find every affected locked spec at once.
- Running `npm test` while the machine is heavily loaded gives false unit-test timeouts. The gate should warn, or defer, when the load average is high.
