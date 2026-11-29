# TASK-3.18 Q&A (autopilot, 2026-11-28)

## Q-1 Delay shape and range
Recommended: uniform whole milliseconds over 800–2900 ms. This stays inside REQ-011.2's 0.8–3.0 s and leaves 100 ms of slack for rendering and timers, so the wall-clock check of AC#1 doesn't flake. AC#2 still holds: the chance that none of 200 gaps is under 1.2 s is below 1e-18.
**Answer: auto-accepted (recommended).**

## Q-2 Source of the random delay
Recommended: draw one `crypto.getRandomValues(new Uint32Array(1))` word per bot action, injectable for tests. It never comes from, and never uses up, the replay-code or bot-seed streams, and it is never stored.
**Answer: auto-accepted (recommended).**

## Q-3 Leave table mid-hand at Realistic
Recommended: while leaving, bots act with a 0 ms delay, so the hand finishes quickly before Home opens.
**Answer: auto-accepted (recommended).**
