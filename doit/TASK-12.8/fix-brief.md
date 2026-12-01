# Fix brief — TASK-12.8 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] e2e/bot-banter-replay.spec.ts:wiring-only-covered-by-opt-in-slow-test (code review)
- Where: e2e/bot-banter-replay.spec.ts:10
- Problem: The App -> TableScreen -> Table -> useBanter(enabled) wiring for botBanter has no check in any test that runs on every push. The only test that renders the real Table with banter off is this replay spec, and it is skipped unless TLH_SLOW_TESTS=1. If App.tsx:559 stopped passing botBanter, TableScreen.tsx:47 stopped forwarding it, or Table.tsx:831 dropped the 4th argument, npm test and npm run e2e would both still pass. The vitest tests call useBanter directly, and e2e/bot-banter.spec.ts only checks the checkbox state and the stored settings, never bubbles. A-6 moved the test to the slow group because it was expected to play about 60 hands in up to 240 s. With the pinned WORDS the first bubble comes at hand 5, so the test plays 5 hands and runs in about 4 s.
- Evidence: grep for botBanter= finds only src/ui/App.tsx:559 and src/ui/TableScreen.tsx:47, with no test that renders Table or TableScreen with botBanter. `TLH_SLOW_TESTS=1 npx playwright test e2e/bot-banter-replay.spec.ts` passed in 3.7 s (chromium) and 4.0 s (webkit). Run B's per-step `bubbles(off).count() === 0` assertion is the only check that would catch a broken prop chain.
- Expected fix: Remove the `test.skip(process.env.TLH_SLOW_TESTS !== '1', ...)` line and take e2e/bot-banter-replay.spec.ts out of the `e2e:slow` script in package.json, so the test runs in the normal e2e run. It is a correctness check that takes about 4 s, not a speed check. Lower the 240 s timeout to match, and record the change as an A-6 update in the spec. Another option is a fast vitest test that renders <Table botBanter={false}> or <TableScreen> on a scripted bubble scene and asserts there is no .banter-bubble.


## Orchestrator decisions (recorded deviation from the locked spec's A-6)
- **Q-2 (auto-accepted, orchestrator):** A-6 is reversed. The replay runs in about 4 s, not 240 s, so it belongs in the every-push e2e run.
  - Remove the `TLH_SLOW_TESTS` skip from `e2e/bot-banter-replay.spec.ts` and the file's entry in the `package.json` `e2e:slow` script.
  - Lower the timeout to fit the real run time.
- **Also fold in the two MINORs:**
  - Play to hand H+5 in both runs, not just to H, so that hands where the banter log and the 10-hand cap differ get compared too.
  - Import `headerHand` from `e2e/support/hand-records.ts` instead of re-implementing it.
- The file is unlocked for strengthening only. Use the Edit tool and never remove an assertion.
- Run one suite at a time, and make sure no test run is still going when you stop.
