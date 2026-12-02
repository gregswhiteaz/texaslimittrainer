import { useEffect, useRef } from 'react';
import { useHeadingFocus } from '../useHeadingFocus';

export const END_FAILED_HEADING = 'Session report not saved';
export const END_FAILED_MESSAGE =
  'The session report could not be saved. Retry the save, or go back to Home.';

export interface EndFailedScreenProps {
  /** True while the retried end runs: Retry is disabled. */
  readonly retrying: boolean;
  readonly onRetry: () => void;
  readonly onHome: () => void;
}

/** TASK-13.15: shown on the ending screen after Leave table could not end the session (D-1). */
export function EndFailedScreen({
  retrying,
  onRetry,
  onHome,
}: EndFailedScreenProps): React.JSX.Element {
  const heading = useHeadingFocus(true);
  const retryButton = useRef<HTMLButtonElement>(null);
  const wasRetrying = useRef(retrying);
  // A failed retry re-enables Retry; WebKit leaves focus on the body after disabling it (TASK-13.14 D-3).
  useEffect(() => {
    if (wasRetrying.current && !retrying) retryButton.current?.focus();
    wasRetrying.current = retrying;
  }, [retrying]);
  return (
    <main className="screen error-screen">
      <h1 ref={heading}>{END_FAILED_HEADING}</h1>
      <p className="error-message">{END_FAILED_MESSAGE}</p>
      <div className="report-actions">
        <button
          ref={retryButton}
          type="button"
          className="end-failed-retry"
          disabled={retrying}
          onClick={onRetry}
        >
          Retry
        </button>
        <button type="button" className="button-outline" onClick={onHome}>
          Back to Home
        </button>
      </div>
    </main>
  );
}
