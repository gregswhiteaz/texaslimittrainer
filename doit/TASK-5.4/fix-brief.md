# TASK-5.4 fix brief (build block resolved: qa.md Q-4)
These files are now unlocked:
- e2e/sit-and-go-see-results.spec.ts
- tests/ui/sit-and-go-see-results.acceptance.test.tsx (TASK-5.8)
- e2e/sit-and-go-leave.spec.ts (TASK-5.11)

1. FIRST, before any gate run, re-pin the seeds (stacks, button and/or replay words) so the scenarios work at the hand's real level:
   - **See-results bust:** the user must still make a decision (a Call button, so the review opens) and then bust, giving 3rd of 6.
   - **Leave mid-hand:** the user must still reach "Folded" before the hand ends, in Chromium and WebKit, giving 2nd of 6.
   - Keep every asserted result and every assertion. Change the matching words pin in the TASK-5.8 acceptance test the same way.
   - Find the words with a scratch script in the session scratchpad.
2. Delete blocked.json.
3. Run the full SPEC-14 e2e list, one spec at a time, in both browsers: sit-and-go-finish, -see-results, -leave, -start, -empty-seat, -chips, home-snapshot-finish, report-finish. Then run `npm test`.
4. If another spec fails, write blocked.json naming it and stop.
