# Fix brief — TASK-17.1 (judge round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. SPEC-14 failed
- Expected: npm run e2e all green (spec §5: every e2e test must pass); the pinned review of hand 1 reads Flop: Call $4 / advice Fold / Minor error; Turn: Call $8 / Fold / Major error; River: Call $8 / Fold / Major error
- Actual: Flop advice is now 'Call $4' graded Correct; Turn and River are graded Minor error instead of Major error (advice still Fold). The badge background colours asserted right after it would move too.
- Observed via: npm run e2e (Playwright, both browsers), then re-run of the single test on the branch and on base

## 2. [HIGH] J-1-01
- Problem: Expected npm run e2e fully green. Actual: e2e/review.spec.ts 'after a played hand the review opens beside the table, holds the next hand and Deal next hand deals hand 2' fails in chromium and webkit. Its pinned hand-1 review (a check/call hand on Jd 6h 9h 3c 8s) now shows the flop advice as 'Call $4' graded Correct (pinned: Fold, Minor error), and the turn and river calls graded Minor error (pinned: Major error). It passes at base 630bc01, so the bluff-share change causes it. This file is not in the spec's unlocked list, and the build never ran e2e.
- Expected fix: Make the review e2e pass without weakening it. Either get approval to re-pin that one locked e2e spec (entries and badge colours) as a Q-3-style re-pin with a TASK-17.1 comment, or re-point its pinned hand to a deck/moves whose graded review still shows the specified Fold / Minor / Major / Major pattern. Then run the full npm run e2e and record the result in the build log.


## Decision Q-8 (autopilot)
e2e/review.spec.ts is unlocked under TASK-9.1 and TASK-15.2. Prefer re-pointing the hand-1 scenario (deck/moves) so the existing assertions (flop Fold graded Minor error, turn and river Major error, badge colours) still hold; only if no such deal can be found, re-pin the entries and colours with a `// TASK-17.1:` comment. Never remove an assertion. Then run the full `npm run e2e` (both browsers; not concurrently with npm test) and record the result in build-log.md.
