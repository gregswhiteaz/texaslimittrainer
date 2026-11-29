# TASK-2.10 Q&A (autopilot, 2026-11-28)

## Q-1 Stored last-config record format (D-1)
Store it in the existing `meta` store under key `'lastConfig'` as `{ gameType, players, stake (cash only), preset, styles[] }`, with styles in Opponents-row (clockwise) order and no version field. This needs no database version bump.
**Answer: auto-accepted (recommended).**

## Q-2 Locked-test edit in `e2e/players-choice.spec.ts:151-152` (owner TASK-2.2) (D-2)
Unlock the file under TASK-2.2 and change line 152 to expect the size just started (`label`) instead of `'6 (6-max)'`. The check count stays the same.
**Answer: auto-accepted (recommended).**
