# TASK-3.16 Q&A (autopilot, 2026-11-29)

The spec writer judged that this fits one story (budget 14 files, 1300 lines). The story stays whole.

## Q-1 (AC#3) Which action button, if any, carries the red accent?
Recommended: none. Fold, Check, Call, Bet and Raise all stay neutral, so the learner isn't nudged toward any action. Red stays on the Hint toggle, the to-act seat, the selected Speed option and Deal next hand.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Table position when the review panel opens
Recommended: an 832 px table fixed at the left, with the right column always reserved for the panel, so nothing moves when the panel opens.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Hide the "TLH Trainer" page heading visually on the Table screen
Recommended: yes, with CSS only. The heading stays in the markup and keeps focus, so the locked h1 check still holds.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-4 (AC#2) Where navy #1F3A6E and silver #C9CED6 go
Recommended: navy fill on the Home and Leave table buttons, and silver for the bot seats' style · stack line.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-5 Six locked-test edits, helper moves only
The edits change no assertion, expected value or test name:
- `e2e/table.spec.ts` (TASK-3.1), which also drops the unreachable `?? ''` fallback
- `e2e/action-bar.spec.ts` (TASK-3.2)
- `e2e/table-display.spec.ts` (TASK-3.3, TASK-10.2)
- `e2e/next-hand.spec.ts` (TASK-3.4)
- `e2e/review.spec.ts` (TASK-9.1)
- `e2e/home.spec.ts` (TASK-2.1, `countReplayDraws` only)
**Answer: auto-accepted (recommended).** The orchestrator unlocks each file under every owner and notes it on the owner tasks.

## Recorded deviation (CI fix, orchestrator, 2026-11-29)
Linux CI showed seats 4 and 5 overlapping at 10 players. The builder capped the seat box sizes so they no longer depend on the font, and re-placed seats for 8–10 players; layouts for 2–7 players are unchanged. Visible effects to review:
- the user seat shows the name and position on two lines ("You" / "Cutoff")
- with very wide fonts, a long bot style text can be cut with an ellipsis; the stack always shows in full
