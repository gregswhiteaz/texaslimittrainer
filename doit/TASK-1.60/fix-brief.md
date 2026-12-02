# Fix brief — TASK-1.60 (resolve BUILD blocked.json and finish)

Recorded deviation (qa.md Q-3, auto-accepted): SPEC-03 uses the two-hop form (handler posts one more MessageChannel hop before setting data-ticked).

1. Make e2e/paused-clock-turn.spec.ts SPEC-03 the two-hop form if it is not already, and confirm the red-before/green-after evidence is in build-log.md.
2. Finish verification: SPEC-05 locked e2e/session-clock.spec.ts under TLH_E2E_MC_LAG=20 (both browsers, --timeout 90000); full `npm test`; full `npm run e2e` (Q-1 gate); `TLH_SLOW_TESTS=1` realistic-pace, speed-choice, table-speed both browsers; `npm run lint`; typecheck.
