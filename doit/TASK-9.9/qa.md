# TASK-9.9 Q&A (autopilot, 2026-11-30)

## Q-1 Where and how the label and note appear in a review entry (user-visible)
Recommended (a): reuse the hint card's layout (TASK-8.4 D-2).
- Approximate label: a 13px #c9ced6 line directly under "You: … · Advice: …", shown exactly as written (lower case).
- Short-stack note: its own paragraph (14px, #f2f3f5, weight 600) after the explanation and before the opponent list.
- Parts: data-part "approximate" and "short-stack".
**Answer: auto-accepted (recommended).** Listed for the user's review.

## A-1 (recorded): stored data format unchanged
The label and note are worked out from each decision's stored view when the review is built. Nothing is added to hand records.
