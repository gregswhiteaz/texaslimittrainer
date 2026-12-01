# TASK-11.11 Q&A (autopilot, 2026-11-30)

## Q-1 Verdict wording (user-visible)
Recommended: one line.
- Met: "G-2 goal met: 3.1 Major errors per 100 hands in hands 4,001–5,000, at most half your first-1,000 rate of 6.2."
- Not met: "G-2 goal not met: 3.2 Major errors per 100 hands in hands 4,001–5,000, more than half your first-1,000 rate of 6.2."
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Where the verdict goes
Recommended: the last line inside the Major-error card, as p.stats-g2-verdict[data-met]. It is green when the goal is met and amber when it is not, using the report's label colours.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 (AC#6, the user's choice) Caption convention
Recommended: **keep the goal tag in both captions**. BB100_GOAL becomes "Dashed line: break-even (G-3)", which is the storyboard text. No locked test changes.
The alternative, dropping the tag from both, would need 4 locked e2e specs unlocked.
**Answer: auto-accepted (recommended).** AC#6 names this as the user's choice, so it is flagged for the user's review. It is reversible.
