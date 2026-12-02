import { useEffect, useLayoutEffect, useRef } from 'react';

export const SAVE_FAILED_HEADING = 'Last hand not saved';
export const SAVE_FAILED_MESSAGE =
  'The last hand could not be saved, so no new hand will be dealt. Retry the save, or leave the table.';

export interface SaveFailedDialogProps {
  /** True while the retried write runs: Retry is disabled. */
  readonly retrying: boolean;
  readonly onRetry: () => void;
  readonly onLeave: () => void;
}

/** REQ-053.2 (TASK-13.3): the modal Retry / Leave table choice after the last hand's write failed. Escape is
 *  ignored, as in BustDialog; showModal focuses Retry, the first button. */
export function SaveFailedDialog({
  retrying,
  onRetry,
  onLeave,
}: SaveFailedDialogProps): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  const wasRetrying = useRef(retrying);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element !== null && !element.open) element.showModal();
  }, []);
  // A failed retry re-enables Retry; WebKit left focus on the dialog after disabling it (TASK-13.14 D-3).
  useEffect(() => {
    if (wasRetrying.current && !retrying) retryButton.current?.focus();
    wasRetrying.current = retrying;
  }, [retrying]);
  return (
    <dialog
      ref={dialog}
      className="save-failed-dialog"
      aria-labelledby="save-failed-heading"
      onCancel={(event) => event.preventDefault()}
      // Chromium closes a modal on a second Escape without a cancelable cancel event, so stop the key itself.
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.preventDefault();
      }}
    >
      <h2 id="save-failed-heading">{SAVE_FAILED_HEADING}</h2>
      <p>{SAVE_FAILED_MESSAGE}</p>
      <div className="save-failed-actions">
        <button
          ref={retryButton}
          type="button"
          className="save-failed-retry"
          disabled={retrying}
          onClick={onRetry}
        >
          Retry
        </button>
        <button type="button" className="save-failed-leave" onClick={onLeave}>
          Leave table
        </button>
      </div>
    </dialog>
  );
}
