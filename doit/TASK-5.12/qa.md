# TASK-5.12 Q&A (autopilot, 2026-12-01)

## Q-1 May Home end a stored finished-but-unended sit-and-go? (D-1, touches stored data)
Recommended: yes. End it at the session's own `updatedAt` and write its Session Report. This mirrors `endPausedSessions` (`src/storage/hand-store.ts:520-542`). It also applies once to any such record already in the browser.

Alternatives:
- End it at "now". It could then jump ahead of later games in the Last session panel.
- Only end records written after this build. That needs a format change.
- Leave the records unended.

**Answer: auto-accepted (recommended).**

Autopilot reasoning: this is the story's own AC#1. It only adds data (`endedAt` and a report) and deletes nothing. A session with a finishing position always has hands, so the 0-hand delete path in `ended` cannot apply. There is no format change and no DB bump. Building it doesn't touch the user's real data.

Flagged for the user's review in the final report. Scope extra A-3 (the ending-screen report fallback) is kept because it closes a race that this story would otherwise introduce.
