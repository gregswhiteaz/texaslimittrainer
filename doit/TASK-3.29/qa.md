# TASK-3.29 Q&A (autopilot, 2026-11-29)

## Q-1 Layout for big showdown results at 9–10 seats (D-1)
Recommended (a): at 9–10 seats, once a result shows, it becomes a scrolling window.
- The board is pinned at y 204, clear of the top seats.
- The window is 330 × 136 px: "Hand over" plus 3 rows.
- Extra rows scroll, with an always-visible 6 px scrollbar.
- The window is focusable (`tabIndex=0`) only when it can scroll, which needs 4 or more rows.
- Tables with 8 or fewer seats are unchanged.
- No locked test needs editing.
**Answer: auto-accepted (recommended).** Listed for the user's review: at a 9–10 seat table, a showdown with many shown hands now needs scrolling to see them all.
