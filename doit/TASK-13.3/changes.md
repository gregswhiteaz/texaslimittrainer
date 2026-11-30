# TASK-13.3 changes (BUILD)

- `src/ui/table/useTableSession.ts` — modified: `handSave` state (`'saved' | 'failed' | 'retrying'`) and `retrySave()`; the done hand's write inputs kept in a ref and one `writeHand()` used by the first attempt and every retry (A-4); a rejection outside leaving sets `'failed'` and logs as before (A-5); auto-deal and sit-and-go end timers armed only while `'saved'`, and the sit-and-go end notifies only on a resolved write (D-1, Q-3).
- `src/table/decision-grades.ts` — modified: `retryFailedGrades` re-requests only the rejected grades, each new promise marked handled (A-3).
- `src/ui/table/SaveFailedDialog.tsx` — new: modal "Last hand not saved" dialog with Retry (disabled while retrying) and Leave table; exports `SAVE_FAILED_HEADING`, `SAVE_FAILED_MESSAGE` (D-2, Q-1, Q-2).
- `src/ui/table/Table.tsx` — modified: `saveFailed` prop on `TableView` renders the dialog and suppresses the bust dialog; `Table` wires `handSave`/`retrySave`.
- `src/ui/styles.css` — modified: `.save-failed-*` classes join the shared dialog rules.
- `tests/table/decision-grades-retry.test.ts` — new: SPEC-09 unit tests.
- `tests/ui/save-failed-dialog.acceptance.test.tsx` — new: SPEC-08 markup and precedence.
- `tests/ui/screen-list.acceptance.test.ts` — modified (locked, unlocked per Q-5/D-3): dialog list adds `SaveFailedDialog`.
- `tests/ui/play-money.test.ts` — modified (not locked): the hardcoded UI fixture gains `SaveFailedDialog`, as `SCREEN_LIST` now has its entry; the expected dialog lists follow. Not in spec §5, but needed because the screen list changed.
- `e2e/support/write-faults.ts` — new: test-only IndexedDB hand-write fault injection (`installWriteFaults`, `armWriteFault`, `writeFaultsFired`; A-2).
- `e2e/support/fault-injection.ts` — modified: counts grade requests (`__tlhGradeRequests`, `gradeRequests`).
- `e2e/support/screen-list.ts` — modified: `save-failed-dialog` entry.
- `e2e/save-failed.spec.ts` — new: SPEC-01 to SPEC-07 and SPEC-10.
- `e2e/play-money.spec.ts` — modified (locked, unlocked per Q-5/D-3): visits the save-failed dialog on hand 13, then Retry.
- `e2e/grade-failure.spec.ts` — modified (locked, unlocked per Q-5/D-3): Leave table located inside the save-failed dialog.
- `e2e/hand-records.spec.ts` — modified (locked, unlocked per Q-5/D-3): Leave table located inside the save-failed dialog.
- `docs/storage/hand-records.md` — modified: "Write failure" describes the dialog, Retry and Leave table.
- `docs/storage/sessions.md` — modified: per-hand write points to the dialog.

No new dependencies.
