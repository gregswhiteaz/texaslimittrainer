# TASK-5.2 fix brief (build block, resolved by the orchestrator: qa.md Q-5)

1. `tests/ui/bust-continue.acceptance.test.tsx` is now unlocked under TASK-9.2. Make this edit FIRST:
   - In the case "a held review with chips left or in a sit-and-go shows Deal next hand", re-pin only the sit-and-go input to a hand where only a bot busts, e.g. `withFinalStacks([0, 1979, 1500, 1500, 1500, 2521], sitAndGo)`. Use whatever matches the file's seat order and keeps chips summing correctly.
   - Keep 3 cases with 2 checks each, keep the test name, and drop or loosen no assertion.
2. Delete doit/TASK-5.2/blocked.json.
3. Run, one after another: `npm run typecheck`, `npm run lint`, `npm test`. Then run the golden suite (`npx vitest run tests/golden`), and only then let the gate run. Don't run Playwright at the same time as the gate.
