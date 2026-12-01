# TASK-12.8 Q&A (autopilot, 2026-12-01)

## Q-1 Toggle placement and three locked-test edits (D-1, D-5)
Recommended: a native checkbox labelled `Bot banter`, the last control in Display, placed after "Show opponent styles at the table". It needs three locked-test edits:
1. `e2e/settings.spec.ts` (TASK-12.1): add 'Bot banter' to the control list (line 84) and to the Tab order (line 95).
2. `tests/ui/settings-overlay.acceptance.test.tsx:163` (TASK-12.3): change the input count from 6 to 7. The every-input-disabled check is unchanged.
3. `tests/ui/opponent-styles.acceptance.test.tsx:87` (TASK-12.2): change the Display checkbox count from 1 to 2. Line 81 still pins exactly one styles toggle.

No assertion is removed. Alternatives: place it in Play, or use a longer label.

**Answer: auto-accepted (recommended).** Listed for the user's review.

## Spec Detective decision (assumption, not a question)
The AC#3 browser replay check runs about 60 hands with a 240 s timeout. It moves to the opt-in slow e2e group, per the standing rule that slow checks are never part of every push. The fast vitest 1,000-hand on/off comparison still proves AC#3 on every push.

## Q-2 Reverse A-6: replay check back in the every-push suite (review r1 MAJOR)
The slow-group move assumed a run of about 60 hands taking 240 s. It actually runs in about 4 s, because the first bubble comes at hand 5. In the slow group, nothing that runs on every push checks that the setting reaches the banter hook.

Recommended: move it back to the normal e2e run and extend it to H+5 hands.

**Answer: auto-accepted (recommended).** This is a recorded deviation from the locked spec's A-6.
