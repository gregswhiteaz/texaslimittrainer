import { useEffect, useLayoutEffect, useRef } from 'react';

export interface ResetDataDialogProps {
  /** True while the deletion runs: both buttons disabled, Escape ignored. */
  readonly deleting: boolean;
  /** True after a failed deletion: shows the failure alert. */
  readonly failed: boolean;
  readonly onConfirm: () => void;
  /** Cancel button, Escape and any close. */
  readonly onCancel: () => void;
}

/** TASK-12.4: asks before Reset all data deletes everything. Cancel is focused and Escape acts as Cancel (A-3).
 *  It is nested in the Settings overlay's dialog at the table, so its events stop here and never reach the
 *  overlay's close and Tab handlers (D-6). */
export function ResetDataDialog({
  deleting,
  failed,
  onConfirm,
  onCancel,
}: ResetDataDialogProps): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element !== null && !element.open) element.showModal();
    cancel.current?.focus();
  }, []);
  // The focused button was disabled while deleting, so a failure puts focus back on Cancel.
  useEffect(() => {
    if (failed) cancel.current?.focus();
  }, [failed]);
  return (
    <dialog
      ref={dialog}
      className="reset-data-dialog"
      aria-labelledby="reset-data-heading"
      aria-describedby="reset-data-text"
      onCancel={(event) => {
        event.stopPropagation();
        if (deleting) event.preventDefault();
      }}
      // Chromium closes a modal on a second Escape without a cancelable cancel event, so stop the key itself.
      onKeyDown={(event) => {
        event.stopPropagation();
        if (deleting && event.key === 'Escape') event.preventDefault();
      }}
      onClose={(event) => {
        event.stopPropagation();
        onCancel();
      }}
    >
      <h2 id="reset-data-heading">Delete all your data?</h2>
      <p id="reset-data-text">
        Every session, hand, report, statistic and setting stored in this browser will be
        permanently deleted. There is no backup, so this cannot be undone.
      </p>
      {failed && (
        <p role="alert" className="reset-data-error">
          Your data could not be deleted, so nothing was changed.
        </p>
      )}
      <div className="reset-data-actions">
        <button
          ref={cancel}
          type="button"
          className="reset-data-cancel"
          disabled={deleting}
          onClick={() => dialog.current?.close()}
        >
          Cancel
        </button>
        <button
          type="button"
          className="reset-data-confirm"
          disabled={deleting}
          onClick={onConfirm}
        >
          Delete everything
        </button>
      </div>
    </dialog>
  );
}
