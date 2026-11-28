## BUILD (builder)
- Applied C-1 to C-8 and the 2 texts with a scratch script that checked each before-token, then rewrote the JSON (round-trip is byte-exact; prettier clean).
- The scratch cell diff against 6089250e shows exactly 19 cells and 2 texts, all matching §5, and six-max.json is unchanged. The sign-off package is written at /private/tmp/claude-501/-Users-gregwhite-Documents-claudeworkspaces-limitholdem/4f7a755b-7d9f-4f95-8508-90fc0fabf0c8/scratchpad/t738/signoff.md, and there is no blocked.json.
- Added tests/advice/chart-review.acceptance.test.ts (4 tests, SPEC-01 to SPEC-05; 37 SHA-256 pins).
- `npm run lint` and `npm run typecheck` exit 0.
- `npm test` (run alone): 360 files passed, 11 skipped; 1599 tests passed, 60 skipped.
- `npm run test:slow` (run alone): 27 files and 114 tests passed.
- Two early gate runs failed only on playtest timeouts (check-styles, bot-results). They overlapped with a concurrent test:slow run, and the suites passed when re-run alone.
- Re-pins: none.
