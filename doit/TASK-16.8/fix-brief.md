# Fix brief — TASK-16.8 (after build blocked, attempt 1)

Recorded deviation from the locked spec (approved by the orchestrator, qa.md Q-3): SPEC-14 said nothing under `e2e` changes. The Maniac's approved bluffs change three seeded replays where Cal (Maniac) plays. Re-pin ONLY these, to the actual new results, keeping each assertion's count and exactness, each edit commented `// TASK-16.8: Maniac bluffs (Q-1/Q-3) changed this seeded result`:
1. e2e/next-hand.spec.ts:146 — `Cal wins $50 · Two pair, eights and threes` → the new exact text.
2. e2e/review-numbers.spec.ts:167 — clicks `['call','call','call','call']` → the new exact sequence; also re-pin any numbers in that test that follow from the changed sequence, exactly.
3. e2e/review.spec.ts:241 — `Cal wins $50` → the new exact text.
All three files are unlocked. If a re-pinned test then checks something that no longer makes sense for the hand (e.g. the hand no longer reaches the state the test is about), do NOT weaken it: pick a different seed/code that reaches that state with the same assertions, or write blocked.json.

Gate budget (Q-4): base_commit is now 9b2d747d, so only this story's lines count.

Then run, one at a time in the foreground: `npm run e2e`, `npm test`, lint/typecheck. The slow group already passed on this code and need not be re-run unless you change src/. Add the three files to changes.md. Leave no background processes.
