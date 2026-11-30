# TASK-8.4 Q&A (autopilot, 2026-11-30)

## Q-1 Where and how the approximate label and the short-stack note appear on the hint card (user-visible)
Recommended (a):
- **Label:** a small muted line (13px, #c9ced6) directly under "Recommended: …". It is shown exactly as written, in lower case.
- **Note:** its own paragraph (14px, #f2f3f5, weight 600) directly after the explanation and before the opponent list.
- **Parts:** data-part "hint-approximate" and "hint-short-stack".
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Detective decision A-5 (determinism)
SPEC-06(a) used a random user seat with a fallback that deals up to 5 more hands. That design can be flaky, so the 7-seat browser check uses the deterministic `seven-seat-hint` harness scene, or a stubbed seat. There is no random-seat loop. The 6-seat no-label check is deterministic in the same way.
