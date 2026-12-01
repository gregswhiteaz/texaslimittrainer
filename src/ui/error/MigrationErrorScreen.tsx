import { useHeadingFocus } from '../useHeadingFocus';

export const MIGRATION_HEADING = 'Your data could not be updated';
export const migrationMessage = (from: number, to: number): string =>
  `Could not update your data from version ${from} to ${to}.`;
export const MIGRATION_KEPT =
  'Nothing was changed: your hands, sessions and settings are kept as they were. A later version of TLH Trainer will update them.';

/** Shown in place of the whole app when a stored-data migration failed (TASK-13.7 D-3). It names only the
 *  step (D-4) and has no controls, so nothing can start a session or write (D-5). */
export function MigrationErrorScreen({
  from,
  to,
}: {
  readonly from: number;
  readonly to: number;
}): React.JSX.Element {
  const heading = useHeadingFocus(true);
  return (
    <main className="screen error-screen">
      <h1 ref={heading}>{MIGRATION_HEADING}</h1>
      <p className="error-message">{migrationMessage(from, to)}</p>
      <p className="error-message">{MIGRATION_KEPT}</p>
    </main>
  );
}
