# TASK-12.6 continue-build brief (orchestrator, resolves blocked-1.json)

Recorded deviation from the locked spec (judge on substance): SPEC-10 lists tests/ui/settings-overlay.acceptance.test.tsx as unchanged, but the new Play checkbox makes the loading overlay's input count 4. qa.md Q-2 approves re-pinning it; the file is unlocked under TASK-12.3 for that edit only.

1. tests/ui/settings-overlay.acceptance.test.tsx:162-163 — change `toHaveLength(3)` to `toHaveLength(4)` with the Edit tool. Nothing else in that file.
2. Finish the rest of the spec the previous run left undone (see build-log.md): e2e/auto-open-review.spec.ts (SPEC-03..06, SPEC-08), docs (docs/ui/navigation.md, docs/ui/review.md), then format, lint, typecheck, full npm test.
3. Run the locked realistic-speed e2e (realistic-pace, speed-choice, table-speed) in Chromium and WebKit, then the full Playwright suite once, alone.
4. Update changes.md and build-log.md (note the deviation).
