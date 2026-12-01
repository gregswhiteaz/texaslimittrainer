# TASK-13.3 Q&A (autopilot, 2026-11-30)
Q-1 to Q-5 below were all auto-accepted (recommended) and are listed for the user's review.

## Q-1 Dialog text
- Heading: "Last hand not saved"
- Message: "The last hand could not be saved, so no new hand will be dealt. Retry the save, or leave the table."
- Buttons: "Retry" and "Leave table"

## Q-2 Dialog behaviour
- Modal, like Out of chips: Escape is ignored and the rest of the table is unusable.
- Focus starts on Retry. Retry is disabled while it runs, and the dialog stays open meanwhile.
- When the retry succeeds, the dialog closes and the next hand follows the normal 1.5 s delay, or waits for the review panel.

## Q-3 Other write-failure paths
- Bust: the save dialog shows first, then Out of chips.
- Sit-and-go final hand: the save dialog shows, and the results follow a successful Retry.
- Leaving mid-hand: unchanged.
- A failed report write on Leave table: unchanged in this story, and it becomes a follow-up task.

## Q-4 Leave table while the hand is unsaved (data-loss choice)
- No extra save attempt. The report covers the stored hands only.
- The user has just been told the hand was not saved. No previously stored data is touched.
- **Flagged for the user's review.**

## Q-5 Edits to locked tests
Recommended: approve the edits listed in spec §5.
- tests/ui/screen-list.acceptance.test.ts: add 'SaveFailedDialog'.
- e2e/play-money.spec.ts: visit the dialog.
- e2e/grade-failure.spec.ts:83 and e2e/hand-records.spec.ts:305: use the dialog's Leave table button.
