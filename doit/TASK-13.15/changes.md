# TASK-13.15 changes (BUILD)

- `src/ui/end-left-session.ts` — new: `endLeftSession(ender, sessionId, endedAt)` and `EndOutcome`; one end attempt as `report` / `home` / `failed`, never rejects, keeps today's `ConstraintError` → `getReport` fallback and the `Session could not be ended` log (D-3, A-2).
- `src/ui/error/EndFailedScreen.tsx` — new: the `Session report not saved` screen with Retry and Back to Home; exports `END_FAILED_HEADING`, `END_FAILED_MESSAGE`; heading focus on mount, Retry refocused after a failed retry (D-1, D-2, A-3).
- `src/ui/App.tsx` — modified: the ending effect uses `endLeftSession` at one `endedAt`; `endFailure` state (D-4) and `endInFlight` ref guard (A-4); `retryEnd` (same `endedAt`, A-1) and `endFailedHome`; `leave` clears `endFailure`; `case 'ending'` renders `EndFailedScreen` while the end has failed.
- `src/ui/styles.css` — modified: `.screen .end-failed-retry` added to the primary-button selector list.
- `tests/ui/end-left-session.test.ts` — new: SPEC-05 unit tests.
- `tests/ui/end-failed-screen.acceptance.test.tsx` — new: SPEC-06 markup test.
- `tests/table/session-report-time.test.ts` — modified: SPEC-08 key-order assertion on a report built with one stored hand (AC#3).
- `e2e/support/end-faults.ts` — new (test-only): init script `failSessionEnds(count)` and `endAttempts(page)` (A-5).
- `e2e/session-end-failed.spec.ts` — new: SPEC-01, SPEC-02, SPEC-03, SPEC-07 acceptance e2e.
- `e2e/session-end-retry.spec.ts` — modified (unlocked, Q-4): clicks Back to Home on the failure screen; uses `failSessionEnds(1)` / `endAttempts` from the new helper instead of its local copy (SPEC-04).
- `docs/ui/navigation.md` — modified: "Leave table ends the session" describes the failure screen, Retry and Back to Home.

No new dependencies.

## FIX r1
- `src/ui/App.tsx` — modified: the `endInFlight` boolean became the `endRetry` attempt ref; a Retry applies its outcome only while it is still the current attempt, and Back to Home drops it, so a late outcome no longer replaces Home or leaves a stale `endFailure`.
- `e2e/support/end-faults.ts` — modified (test-only): `holdSessionEnd` init script (the first session-end transaction commits but its `oncomplete` waits for release), `heldEndCommitted(page)`, `releaseSessionEnd(page)`.
- `e2e/session-end-failed.spec.ts` — modified: new test "Back to Home during a Retry stays Home when that Retry saves the report".
