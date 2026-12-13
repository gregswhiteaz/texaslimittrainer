## BUILD (TASK-15.6)
- `advanceToHand` now takes `number | { maxSlices?, dealNext? }` and throws when Deal next hand is visible unless `dealNext: true`. Opted in at save-failed (hand-9 journey via `failHand` option), session-kill (2 calls), hand-records-kill (1 call). New Chromium-only self-test `e2e/advance-to-hand.spec.ts`.
- `npx playwright test e2e/advance-to-hand.spec.ts e2e/save-failed.spec.ts`: 17 passed, 1 skipped (webkit self-test).
- `npm run lint`, `npm run typecheck`: clean. `npm run format` run.
- `npm test`: run twice, 2 then 8 failures, all vitest timeouts (5 s / 60 s) in unrelated src/engine/playtest tests while machine load average was 40-55 from other apps; this change touches only e2e files.
- `npm run e2e`: 898 passed, 48 skipped, 2 failed - e2e/observed-resume.spec.ts:247 (chromium + webkit): its local slice clicks Deal next hand, but the strict helper throws first at line 258. File is locked (TASK-8.6), not unlocked for this build -> blocked.json.
- `npm run e2e:slow -- --project=chromium -g killed`: 2 passed.
- SPEC-06 grep: no removed assertion lines.

## FIX (TASK-15.6, blocked-1)
- Item 1: fixed - `e2e/observed-resume.spec.ts:258` now `advanceToHand(page, 2, slice(page), { dealNext: true })`; listed in changes.md.
- Item 2: `npm run e2e`: 900 passed, 48 skipped, 0 failed. `npm test` run twice (the second on its own): 2085 passed, 71 skipped, 8 failed both times - all vitest timeouts (5 s-120 s) in unrelated playtest/engine-perf/storage/ui/privacy tests. Load average was 36-51, and another session was running vitest perf tests in this repo at the same time. An earlier gate run also collided with my run on the coverage dir lock. Nothing left running.
