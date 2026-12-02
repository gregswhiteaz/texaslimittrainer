# TASK-13.4 Q&A (autopilot, 2026-12-01)

## Q-1 Service worker: hand-written + in-repo Vite precache plugin, or add vite-plugin-pwa/Workbox? (D-1)
Recommended: hand-written, no new dependency (~120-line plugin + ~90-line worker); keeps REQ-058's audit surface minimal, honours the custom --outDir used by the locked build test, and gives TASK-13.8 full control of update timing.
**Answer: auto-accepted (recommended).**

## Q-2 Builder BLOCKED: SPEC-02 expects a review in hands 2–20, but those hands are lone preflop folds (recorded deviation)
Existing rule: a lone preflop fold opens no review (`src/table/review.ts:46` opensReview, REQ-043.12; locked e2e/review.spec.ts).
Recommended (option 1): expect the review only when the user did more than a single preflop fold; otherwise assert no review/Deal-next-hand wait. Hand 1 keeps its full grade + Equity checks.
**Answer: auto-accepted (recommended).** Recorded deviation from SPEC-02's wording; judge on substance.

## Deviations recorded during build (judge on substance)
- D-x Cache lookup uses `cache.match(request, { ignoreVary: true })`: vite preview sends `Vary: Origin`, so the spec's plain match missed crossorigin script/CSS requests offline in Chromium (unit-tested).
- `tests/support/sandbox.ts` gains `tools/pwa/precache-plugin.ts` in CONFIG_FILES (vite.config.ts now imports it); 15 files vs budget 14.
