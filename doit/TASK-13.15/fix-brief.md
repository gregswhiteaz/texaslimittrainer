# Fix brief — TASK-13.15 (orchestrator, review r1 — both reviewers' MINOR, user-visible)

e2e/session-end-failed.spec.ts is unlocked under TASK-13.15 for adding a test (strengthen only).

## 1. MINOR App.tsx:stale-retry-outcome-after-home (code + security)
- Problem: Back to Home stays enabled while a Retry runs. If clicked, the retry's outcome still applies when it settles: a saved report replaces Home (or a table the user just opened), and a failed one leaves a stale `endFailure`.
- Fix: when a Retry settles, apply its outcome only if the app is still showing the ending/failure screen for that same session; otherwise ignore it (the session's stored state is already correct: ended if it saved, paused if not). Do NOT disable Back to Home (that would change the locked SPEC-06 markup test).
- Test: add an e2e case — hold the retry's end transaction (or delay it), click Back to Home, release; assert Home stays shown (no jump to the report) and, if the retry saved, the session is ended (no Resume) and its report exists. Prove it fails without the guard (temporarily remove it), restore, record in build-log.md.

Remove or loosen no assertion. No timers.
