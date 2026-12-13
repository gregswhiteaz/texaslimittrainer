# Fix brief — TASK-15.6 (resolves blocked-1)

**Recorded deviation (orchestrator, autopilot; judge on substance):** e2e/observed-resume.spec.ts is unlocked.

1. Change only line 258 to `advanceToHand(page, 2, slice(page), { dealNext: true })`. List it in changes.md (file 6).
2. Run `npm test`, then the full `npm run e2e`, in the foreground, one after the other; both must be green. If `npm test` times out on unrelated slow tests under machine load, rerun it once on its own. Leave nothing running.
