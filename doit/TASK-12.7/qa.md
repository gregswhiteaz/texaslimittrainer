# TASK-12.7 Q&A (autopilot, 2026-12-01)

## Q-1 Locked-test edits (D-5)
Recommended: approve the locked edits. Each one keeps its test's intent, and no assertion is removed.
1. `e2e/settings.spec.ts` (owner TASK-12.1): add 'Two-colour' and 'Four-colour' to the control list, and add 'Two-colour' to the Tab order, as written in D-5.
2. `tests/ui/default-speed.acceptance.test.tsx:42` (owner TASK-12.5): scope the radio count to `name="default-speed"`, so it stays at 2.
3. **Added by the Spec Detective:** `tests/ui/settings-overlay.acceptance.test.tsx:163` (owner TASK-12.3). The loading overlay's input count goes from 4 to 6 because of the two Deck colours radios. The rule that every input is disabled is unchanged. The draft's sweep missed this one; the count was raised from 3 to 4 in TASK-12.6 Q-2.

**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 D-5 (2) wording cannot pass (builder BLOCKED, SPEC-09)
React's server renderer writes `name` after `disabled`. So in the loading state the substring `<input type="radio" name="default-speed"` matches 0 times. Recommended: amend D-5 (2) to `expect(occurrences(markup, 'name="default-speed"')).toBe(2);`. That still pins exactly two Default speed radios in every state, and no other assertion changes.
**Answer: auto-accepted (recommended).** This is a recorded deviation from the locked spec's D-5 (2) wording. Reviewers and the judge assess it on substance.
