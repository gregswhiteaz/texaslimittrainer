# TASK-3.30 fix brief (recorded deviation from the locked spec, rule 3)

**Problem.** Spec rule 3 has a race:
1. Auto-deal starts hand n+1.
2. A blind puts the user all-in, and hand n+1 busts them before the wait in `toNextHand(n)` returns.
3. The `Hand #n+1` header and the Rebuy dialog are then both visible.
4. Rule 3 clicks Rebuy, which deals n+2, so the wait for `#n+1` times out.

This happened in 3 of 3 runs in the second slow proof.

**Fix (approved by the orchestrator, autopilot).** In `toNextHand`, click Rebuy only when the next hand's header is not visible yet:
`} else if (!(await next.isVisible()) && (await rebuyButton(page).isVisible())) {`
If `#n+1` is already showing, return as usual. The next call, `toNextHand(n+1)`, then handles that hand's bust dialog.

**Constraints.**
- Add or loosen no assertion, constant or timeout. The expect count stays at 27.
- Keep within the 30-line budget.

**Proof.** Rerun the 3× slow proof:
`TLH_SLOW_TESTS=1 PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/rapid-200.json npx playwright test e2e/rapid-pace.spec.ts -g "200 rapid hands" --project=chromium --repeat-each=3 --workers=1 --reporter=list,json`
- All 3 runs must pass.
- At least one annotation must show `rebuys >= 1`. If none does, run again.
- Also run the normal `npx playwright test e2e/rapid-pace.spec.ts`.
