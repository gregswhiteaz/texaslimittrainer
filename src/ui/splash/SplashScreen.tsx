import { useEffect, useRef } from 'react';
import logoUrl from '../../assets/tlh-logo.jpg';

export const SPLASH_LOGO_ALT = 'TLH Trainer';
export const SPLASH_TAGLINE = "Practise fixed-limit Hold'em. Learn from every hand.";
export const SPLASH_LOADING = 'Loading rules engine and strategy charts…';
export const SPLASH_ERROR = 'TLH Trainer could not load its rules engine and strategy charts.';
export const SPLASH_RETRY = 'Retry';

/** Shown on launch until the advice worker has loaded the rules engine and strategy data (TASK-2.12). No `<h1>`,
 *  so Home's heading stays the only level-1 "TLH Trainer". */
export function SplashScreen({
  failed,
  onRetry,
}: {
  readonly failed: boolean;
  readonly onRetry: () => void;
}): React.JSX.Element {
  const retry = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (failed) retry.current?.focus();
  }, [failed]);
  return (
    <main className="screen splash-screen" aria-busy={!failed}>
      <img className="splash-logo" src={logoUrl} alt={SPLASH_LOGO_ALT} width={512} height={512} />
      <p className="splash-tagline">{SPLASH_TAGLINE}</p>
      {failed ? (
        <>
          <p role="alert" className="splash-error">
            {SPLASH_ERROR}
          </p>
          <button type="button" className="splash-retry" ref={retry} onClick={onRetry}>
            {SPLASH_RETRY}
          </button>
        </>
      ) : (
        <>
          <div role="progressbar" aria-labelledby="splash-status" className="splash-progress" />
          <p id="splash-status" role="status">
            {SPLASH_LOADING}
          </p>
        </>
      )}
    </main>
  );
}
