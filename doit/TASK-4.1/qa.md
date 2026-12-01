# TASK-4.1 Q&A (autopilot, 2026-11-29)

## Q-1 Where the action log goes, and how it shares the right column with the Hand Review panel
Recommended (a): the log takes the right column, in the review panel's 400 px box. While the review is open, the review replaces the log. Close review brings the log back. The 832 px table column and the TASK-3.16/3.28/3.29 layout stay untouched.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 All-in wording
Recommended (a): the line ends with " all-in", e.g. "You call $3 all-in" and "Dee raises to $6 all-in".
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Locked-test edit (from the spec)
`tests/ui/table-copy.ts` (owner TASK-3.19) gets new copy-list entries for the action log: `'action-log'`, the `'log-entry'` templates and a `boardCard` placeholder. The file's own rule asks every story that adds Table copy to add entries this way. No existing entry changes.
**Answer: auto-accepted (routine).** Correction: the file is not in any task's locked_tests, so no unlock is needed. The builder adds entries directly.
