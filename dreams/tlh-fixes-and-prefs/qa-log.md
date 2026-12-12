# Q&A log

## Item S-1 — "Double analysis on a river card" (user report, 2026-12-12)
- Replay code 1897ae43640e276f539a26e7bfe1e73d. Screenshot: two RIVER review entries, same board 9♣9♠6♣2♠5♣, both "Major error", advice Fold.
  Entry 1 "You: Raise to $16", required equity 19.0%. Entry 2 "You: Call $8", required equity 10.8%.
- User: "Note that I got conflicting accounts of what my last action was."
- Claude's code reading: the review has one entry per user decision, in order (src/table/review.ts storedReviewEntries). Raise labels show the total ("Raise to $16"); call labels show the increment ("Call $8") (src/table/action-bar.ts actionLabel). The amounts and the falling required equity fit: Ben bets $8 → you raise to $16 → Ben re-raises to $24 → you call $8 more. The review shows neither Ben's re-raise nor the "to" vs "more" difference, so it reads like two versions of one action.
- Q-1 (S-1): Did you raise, then call a re-raise? Options: Yes / No, only one action / Not sure. **Answer: "Yes, raise then call".**
- Q-2 (S-1): Fix for the review? Options: context line + clear wording (Recommended) / group by street / both / leave as is. **Answer: "Leave as is".**
- Outcome: S-1 is not a bug and needs no change. Closed with no requirement.

## Item P-1 — Card back choice (user request, 2026-12-12)
- User (verbatim): "Give me an option for a classic cross-hatch card back design in the settings. The logo is too small to see well. Blue, Green, or Red."
- Context: settings live in src/table/settings.ts (REQ-050); the back is drawn in src/ui/cards/PlayingCard.tsx (data-card="back").
- Q-3 (P-1): Keep the logo back as a choice? **Answer: Keep logo as a choice (Recommended)**, so the choices are Logo / Blue / Green / Red.
- Q-4 (P-1): Default back? **Answer: Blue cross-hatch (Recommended).**
- Q-5 (P-1): Pattern? **Answer: White border + fine lattice (Recommended).**
- Q-6 (P-1): Picker in Settings? **Answer: Small card swatches (Recommended)**, selected on tap and saved at once like the other settings.

## Item P-2 — Fold feedback (user request, 2026-12-12)
- User (verbatim): "When I fold a hand because it's trash, it speeds to the next hand, which is great. But I get no indication whether or not what I did was right. If I fold pocket aces nothing is there to tell me how stupid that was. I was thinking, when a fold is correct, quickly show a green check mark icon on the screen. Maybe it's a green check mark on a black panel that's centralized on the screen, so you can clearly see that you made the right call. If not, then open the hand analysis and wait for the Deal Next Hand to be clicked." Reference image: green check on a black rounded panel; user: "more square and symmetrical".
- Context: src/table/review.ts opensReview() skips the review when the user's only decision was a preflop fold (REQ-043.12, baseline v1.9). Grades: correct / minor / major (src/advice/grade.ts).
- Q-7 (P-2): What should a Minor-error fold do? **Answer: Open the review (Recommended)**, so any fold that isn't Correct opens the review and waits for Deal Next Hand.
- Q-8 (P-2): Check timing? **Answer: ~1 sec, then deal (Recommended).**
- Q-9 (P-2): Which hands show the check? **Answer: Only quick preflop folds (Recommended)**, the hands the review skips today.
- Q-10 (P-2): Wrong fold with auto-open review off? **Answer: Open the review anyway (Recommended).**
- User said P-2 is the "Last change", so intake is complete.

## Solidify — Fold preflop and get feedback (2026-12-12)
- Context found: after a quick fold the bots finish the hand, then the next hand auto-deals 1.5 s after the result (original REQ-024.3).
- Q-11: When does the check appear? Options: the moment you fold (Recommended) / when the hand ends. **Answer: The moment you fold (Recommended).**
- Q-12: An on/off switch for the check in Settings? Options: no switch for now (Recommended) / add a switch, default on. **Answer: No switch for now (Recommended).**
- Q-13: Same in cash and Sit & Go, Rapid and Realistic? Options: same everywhere (Recommended) / cash only. **Answer: Same everywhere (Recommended).**
- Q-14: Confirm drafted REQ-101 and REQ-102 (card back)? **Answer: Confirm both.**
- Q-15: Confirm drafted REQ-103 and REQ-104 (fold feedback)? **Answer: Confirm both.**
- Q-16: Confirm REQ-105 (practice speed) as Should? **Answer: Confirm as Should (Recommended).** The 80% Must ratio is accepted for this small scope: every Must is a direct user request.
