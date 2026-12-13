# Changes — TASK-15.6

- `e2e/support/hand-records.ts` — `advanceToHand` takes `number | { maxSlices?, dealNext? }`; without `dealNext: true` it throws when "Deal next hand" is visible (the next hand is held) instead of clicking it.
- `e2e/save-failed.spec.ts` — `failHand` takes optional `{ dealNext }` forwarded to its `advanceToHand` calls; only the hand-9 journey opts in (locked, TASK-13.3, unlocked per Q-1).
- `e2e/session-kill.spec.ts` — `{ dealNext: true }` on both `advanceToHand` calls (locked, TASK-3.10, unlocked per Q-1).
- `e2e/hand-records-kill.spec.ts` — `{ dealNext: true }` on its `advanceToHand` call (locked, TASK-3.9, unlocked per Q-1).
- `e2e/advance-to-hand.spec.ts` — new Chromium-only helper self-test (SPEC-01, SPEC-02).
- `e2e/observed-resume.spec.ts` — `{ dealNext: true }` on the line-258 `advanceToHand` call (locked, TASK-8.6, unlocked per fix brief).

No new dependencies.
