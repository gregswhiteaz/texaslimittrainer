---
id: doc-281
title: 'TASK-13.14: Harden the save-failed dialog Retry'
type: other
created_date: '2026-12-02T15:38:00Z'
updated_date: '2026-12-02T15:38:00Z'
---
# TASK-13.14: Harden the save-failed dialog's Retry: one write at a time, keep focus after a failed retry

Status: Done · Completed: 2026-12-02 · Epic: TASK-13 · Requirements: REQ-053 (REQ-053.2, follow-up to TASK-13.3) · Branch: doit/TASK-13.14

## What was asked
Two flaws found by the TASK-13.3 judge (J-1-01, J-1-02): (1) two Retry activations in one task each started a hand write; the second failed with `ConstraintError` and the dialog could not be closed although the hand was stored; (2) in WebKit, after a mouse-clicked Retry failed, focus landed on the `<dialog>` instead of Retry. Spec: doit/TASK-13.14/spec.md.

## Assumptions made without asking - please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Only a retried write treats `ConstraintError` as saved; the first attempt keeps today's handling. | yes | AC names a retry; a first-attempt duplicate cannot happen (new session id per mount, rising hand numbers), so it would be a bug worth showing. | Apply the mapping to every attempt |
| A-2 | A retry ending in `ConstraintError` logs nothing (it is a success). | yes | TASK-13.3 A-5 logs failed attempts only. | Add a `console.warn` |
| A-3 | New tests live in new `e2e/save-failed-retry.spec.ts`, copying the small helpers from the locked `e2e/save-failed.spec.ts`. | yes | Avoids unlocking a TASK-13.3 locked file. | Move helpers and unlock |
| A-4 | The "already stored" test uses a test-only fault: the transaction commits but the app is told it failed. | yes | Only real path to that state once the double write is fixed. | Write a record from the test |

## Clarifications and decisions
No questions asked.

## What was built
- `src/ui/table/useTableSession.ts`: a `retryInFlight` ref guards `retrySave` synchronously, so each Retry writes the hand once. On a retry only, a `ConstraintError` from `HandStore.add` counts as saved.
- `src/ui/table/SaveFailedDialog.tsx`: refocuses Retry when `retrying` goes from true to false (the WebKit-only bug).
- `e2e/support/write-faults.ts`: test-only hand-write counter and an "unreported write" fault.
- `e2e/save-failed-retry.spec.ts` (new): acceptance tests.
- `docs/storage/hand-records.md`: "Write failure" and "Immutability" updated.
No change to `HandStore.add`, its transaction, or the first (non-retry) write.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | One write per Retry (double click, Enter, repeated clicks) | e2e, Chromium + WebKit | Pass | judge/round-1.json |
| SPEC-02 | Retry finding the hand stored closes the dialog | e2e with unreported-write fault | Pass | judge/round-1.json |
| SPEC-03 | Focus returns to Retry after failed click | e2e, WebKit | Pass | judge/round-1.json |
| SPEC-04 | Project checks | npm test, lint, typecheck, e2e | Pass | gates/fix-4.json |
| SPEC-05 | Docs | doc review | Pass | docs/storage/hand-records.md |

- Tests were red before the fix (5 of 6). The builder could not stash to read the "2 writes" red because a hook blocks git; the reviewer proved it in a scratch copy. The reviewer's mutations showed each new check can fail on its own.
- `npm test` 2042 passed / 0 failed; lint and typecheck pass; `npm run e2e` 846 passed / 0 failed / 46 skipped (Chromium + WebKit). Branch CI and Visual green at 34bda7db.
- Judge: all 5 SPEC items passed in round 1. Also a production-build (CSP) end-to-end run with an independent fault injector.

## Review
One round, no blocking findings. Security review: no findings (a `ConstraintError` can only mean the same (sessionId, handNumber) key exists; the failed retry rolls back its own writes).

### Non-blocking review notes (deliberately not fixed)
- NIT: A-1 ("only a retry") is not covered by a test (`useTableSession.ts:295`).
- Security (optional): compare `completedAt` if keys could ever be reused.

## How to try it
`npm test`; `npm run e2e` (or run `e2e/save-failed-retry.spec.ts` alone).

## Run metrics
Questions 0 · assumptions 4 · review rounds 1 · judge rounds 1 · gate runs 4 · escalations 0 · changed lines 228 (5 files).

## Known limitations and follow-ups
No actionable follow-ups.
Not tracked: A-1 untested NIT (cannot occur today, below the value bar); optional `completedAt` comparison (only matters if keys are ever reused).

## Lessons for the factory (proposals - not applied)
- The git-blocking hook stopped the builder from reading a red result by stashing; allow a read-only scratch copy or `git stash` in the build sandbox, or document the scratch-copy method.
