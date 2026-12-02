import { useHeadingFocus } from '../useHeadingFocus';

export const NEWER_DATA_HEADING = 'A newer version of TLH Trainer is needed';
export const NEWER_DATA_MESSAGE =
  'Your data was saved by a newer version of TLH Trainer than this one.';
export const NEWER_DATA_ACTION =
  'Nothing was changed. Close TLH Trainer and open it again, or reload the page, to get the latest version.';

/** Shown in place of the whole app when the stored database is newer than this build (TASK-13.8 D-3). It has
 *  no controls: a Reload button could loop while an old worker controls the only tab. */
export function NewerDataScreen(): React.JSX.Element {
  const heading = useHeadingFocus(true);
  return (
    <main className="screen error-screen">
      <h1 ref={heading}>{NEWER_DATA_HEADING}</h1>
      <p className="error-message">{NEWER_DATA_MESSAGE}</p>
      <p className="error-message">{NEWER_DATA_ACTION}</p>
    </main>
  );
}
