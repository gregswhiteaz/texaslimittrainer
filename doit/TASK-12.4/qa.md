# TASK-12.4 Q&A (autopilot, 2026-12-01)

## Q-1 Dialog copy
Recommended: heading "Delete all your data?"; text "Every session, hand, report, statistic and setting stored in this browser will be permanently deleted. There is no backup, so this cannot be undone."; buttons Cancel / Delete everything.
**Answer: auto-accepted (recommended).**

## Q-2 Button position in "Your data"
Recommended: last, after the storage warning (storyboard order: text, then button).
**Answer: auto-accepted (recommended).**

## Q-3 When persistent storage is asked again
Recommended: next launch, as AC#9 says (Settings shows the amber warning until then).
**Answer: auto-accepted (recommended).**

## Q-3a Delete failure
Recommended: dialog stays open with `<p role="alert">Your data could not be deleted, so nothing was changed.</p>`, buttons re-enabled.
**Answer: auto-accepted (recommended).**

## Q-4 Locked e2e/settings.spec.ts (TASK-12.1, 12.2, 12.5, 12.10, 11.15)
Recommended: append `Reset all data…` to the control list and Tab order.
**Answer: auto-accepted (recommended).**

## Q-5 Locked e2e/settings-overlay.spec.ts (TASK-12.3, 1.59)
Recommended: Tab-wrap pair becomes `settings-reset>settings-dialog-close` and the reverse.
**Answer: auto-accepted (recommended).**

## Q-6 Locked tests/ui/storage-warning.acceptance.test.tsx (TASK-12.9)
Recommended: warning, then the button, then `</section>`.
**Answer: auto-accepted (recommended).**

## Q-7 Locked tests/ui/screen-list.acceptance.test.ts (TASK-2.15, 11.1, 12.1)
Recommended: add `ResetDataDialog` to the dialog list.
**Answer: auto-accepted (recommended).**

## Q-8 Locked e2e/play-money.spec.ts (TASK-2.15, 10.2, 11.1, 12.1, 12.3)
Recommended: open the reset dialog from Settings, run the check, Cancel.
**Answer: auto-accepted (recommended).**
