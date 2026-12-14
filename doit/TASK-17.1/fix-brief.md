# Fix brief — TASK-17.1 round 2 of the build (Q-6, Q-7)

1. Q-6: re-pin graded example `graded-postflop-check-major-6max-turn-trips` major aggression margin 29 → 29.2 in tests/golden/graded-examples.json and its row in tests/golden/graded-lines.acceptance.test.ts (already unlocked under TASK-7.36), with the one-line TASK-17.1 comment; add an "Id kept" row to the TASK-17.1 change-log table in docs/advice/golden-spots.md. `npm test` must then be fully green.
2. Q-7: do NOT edit tests/playtest/check-styles-three-seats.acceptance.test.ts. It is now the third expected opt-in slow failure (with the 2 WTSD files); TASK-16.7 owns restoring it. Record this in build-log.md and changes.md.
Do not rerun the 100k playtest or test:slow (figures already recorded); run npm test, lint, typecheck.
