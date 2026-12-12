# Q&A — TASK-14.3 (autopilot)

## Q-1 — Stored format for the card back
Options: (Recommended) field `cardBack` with lower-case strings; this story accepts 'logo' | 'blue'; default 'blue'; a missing field reads as 'blue'; no IndexedDB version bump. (a) accept all four values now; (b) numeric codes; (c) name it `cardBackChoice`; (d) a v7 migration.
**Answer: auto-accepted (recommended)**

## Detective notes
- Cross-story locked-test edits (Unattended approvals): 12 locked tests owned by TASK-12.2/12.5/12.6/12.7/12.8/12.11/12.12 gain `cardBack: 'blue'` in typed Settings literals or expected stored records. Every edit adds a field and keeps every assertion, so the check count is unchanged. They are unlocked under their owners before the build, with reason "TASK-14.3 Q-1".
- A-1 (any other stored value resets to the defaults via the existing fallback) is accepted. It matches how every other field is checked.
