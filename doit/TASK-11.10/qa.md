# TASK-11.10 Q&A (autopilot, 2026-11-30)

## Q-1 Layout of several size blocks under All (user-visible)
Recommended: stack the blocks vertically. Each block keeps the TASK-11.8 look:
- a caption such as "6-max · last 1,000 hands"
- five tiles in one row
- its own count line

A thin divider (1px #2a2f37) and 16px spacing separate the blocks.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 What All shows when no size has a hand (user-visible text)
Recommended: the heading plus the note "No hands yet for these filters." in .stats-style-note.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Edit TASK-11.8's locked e2e/statistics-style.spec.ts:125-129
Recommended: yes. Replace the "Choose a table size" assertions under All with assertions that one 6-max block shows: caption, 5 tiles, the count line, and no note. Nothing else in the file changes.
**Answer: auto-accepted (recommended).**
