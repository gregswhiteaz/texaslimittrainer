# TASK-12.7 continue-build brief (after blocked-1)

Recorded deviation (Q-2, auto-accepted): D-5 (2) is amended. In `tests/ui/default-speed.acceptance.test.tsx:42` use
`expect(occurrences(markup, 'name="default-speed"')).toBe(2);`
instead of the spec's `'<input type="radio" name="default-speed"'` substring. The file is still unlocked (no green gate since the unlock). Change only that line, with the Edit tool.

Then finish the remaining build work:
- `e2e/deck-colours.spec.ts` (SPEC-05 to 08, SPEC-11)
- the docs in `docs/ui/navigation.md`
- `npm run format`
- the full suite, plus the realistic-pace, speed-choice and table-speed e2e tests in both browsers. Run one suite at a time.
