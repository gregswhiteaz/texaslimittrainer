# TASK-8.4 Q&A (autopilot, 2026-11-30)

## Q-1 Where and how the approximate label and the short-stack note appear on the hint card (user-visible)
Recommended (a):
- **Label:** a small muted line (13px, #c9ced6) directly under "Recommended: …". It is shown exactly as written, in lower case.
- **Note:** its own paragraph (14px, #f2f3f5, weight 600) directly after the explanation and before the opponent list.
- **Parts:** data-part "hint-approximate" and "hint-short-stack".
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Detective decision A-5 (determinism)
SPEC-06(a) used a random user seat with a fallback that deals up to 5 more hands. That design can be flaky, so the 7-seat browser check uses the deterministic `seven-seat-hint` harness scene, or a stubbed seat. There is no random-seat loop. The 6-seat no-label check is deterministic in the same way.

## Deviation D-build-1 (SPEC-07 viewport), accepted by the orchestrator
At 390×844 the existing table layout collapses: `.table-main` is 0 px and the hint card is 38 px. That happens before this story's lines are drawn. REQ-060 covers only 1280×720 and larger, and Playwright runs at 1280×720.
Decision: SPEC-07 checks 1280×720 only, with default and wide fonts. The narrow-layout collapse is out of scope here and not required by REQ-060.

## Deviation D-build-2 (sitAndGoUserAt fixture)
The spec's createHand call had no gameType, so the hand was cash and the note could never appear. The builder added `gameType: 'sit-and-go', level: 1`, matching dealHand. This keeps A-3.
