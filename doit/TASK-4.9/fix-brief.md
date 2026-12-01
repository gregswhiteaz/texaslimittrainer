# Fix brief — TASK-4.9 (judge round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. SPEC-10 failed
- Expected: CI green; earlier tests pass untouched.
- Actual: e2e/realistic-pace.spec.ts:221, e2e/speed-choice.spec.ts:350 (Chromium+WebKit) and e2e/table-speed.spec.ts:239 (Chromium+WebKit) fail with 'not reached after 100 ms of fake time' (the bot's decision request is not posted within 100 ms of 1-ms paused-clock steps); reproduced locally on this branch. Unit job: session-clock.test.ts SPEC-07 test timed out at 5000 ms.
- Observed via: gh run view 46625099761 --log-failed; local npx playwright test on the three specs

## 2. [HIGH] J-1-01
- Problem: Expected: the existing realistic-speed pace tests (e2e/realistic-pace.spec.ts 'each realistic bot action shows after 0.8 s and by 3.0 s...', e2e/speed-choice.spec.ts 'realistic chosen on game config makes each of the first 10 bot actions wait 0.8 to 3.0 s', e2e/table-speed.spec.ts 'switching to realistic on the table makes the next bot actions wait 0.8 to 3.0 s') pass unchanged as on main. Actual: on this branch they fail in Chromium and WebKit (CI and locally) with 'not reached after 100 ms of fake time': stepping the paused page clock 1 ms at a time, the bot's next decision request is not posted within 100 fake ms. The page snapshot at failure shows the new clock line ('Played 0:03'), so the new per-second clock tick / its re-render or the new hook wiring is interfering with bot-decision scheduling under the paused clock.
- Expected fix: Bot decision timing at realistic speed must behave exactly as before the clock was added (decision request posted within the same fake-ms window); the header clock must not delay or reschedule bot steps. Do not edit those locked tests.

## 3. [HIGH] J-1-02
- Problem: Expected: CI 'Unit tests with coverage' passes. Actual: tests/table/session-clock.test.ts 'playingMs is written when given, validated when read and absent reads as 0' timed out on CI (5686 ms > 5000 ms default; 3.7 s locally), failing the job.
- Expected fix: That test must finish reliably within the CI timeout (e.g. keep the IndexedDB end-session check light or give it an explicit, justified timeout) while still asserting the same behaviour.

