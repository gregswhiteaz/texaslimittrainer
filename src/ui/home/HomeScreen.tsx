import logoUrl from '../../assets/tlh-logo.jpg';
import type { HomeSnapshot } from '../../table/home-snapshot';
import { updateNoticeText } from '../../pwa/update-notice';
import { useHeadingFocus } from '../useHeadingFocus';

export interface HomeScreenProps {
  readonly onNewGame: () => void;
  /** True when Home is reached from another screen (A-4). */
  readonly focusHeading?: boolean;
  /** undefined: still loading or not provided; null: no paused session; else the entry's subtitle. */
  readonly paused?: { readonly summary: string } | null;
  readonly onResume?: () => void;
  /** When given, the Statistics entry is shown last (TASK-11.1 A-4). */
  readonly onStatistics?: () => void;
  /** When given, the Settings entry is shown last (TASK-12.1 A-1). */
  readonly onSettings?: () => void;
  /** undefined: still loading or not provided; null: no stored report; else the "Last session" panel (TASK-2.16). */
  readonly lastSession?: HomeSnapshot | null;
  readonly onOpenReport?: () => void;
  /** True when no session has ended yet: shows the first-use message instead of a snapshot (TASK-2.17). */
  readonly firstUse?: boolean;
  /** TASK-13.8 D-2: the new version on the first Home after an update; undefined or null: no notice. */
  readonly updatedTo?: string | null;
}

/** REQ-003.3's first-use text (TASK-2.17). */
export const FIRST_USE_MESSAGE = 'No sessions yet — start a new game to begin training.';

/** The latest stored Session Report at a glance, with a link that reopens it (TASK-2.16). */
function LastSession({
  snapshot,
  onOpenReport,
}: {
  readonly snapshot: HomeSnapshot;
  readonly onOpenReport?: () => void;
}): React.JSX.Element {
  return (
    <section className="home-snapshot" aria-labelledby="home-snapshot-title">
      <h2 id="home-snapshot-title">Last session</h2>
      <p className="snapshot-line">{snapshot.line}</p>
      <dl className="snapshot-tiles">
        {snapshot.tiles.map(({ key, label, value }) => (
          <div key={key} className="snapshot-tile" data-tile={key}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {snapshot.topLeak !== null && (
        <p className="snapshot-leak">
          <span className="snapshot-leak-label">Top leak:</span>{' '}
          <span className="snapshot-leak-title">{snapshot.topLeak}</span>
        </p>
      )}
      <button type="button" className="snapshot-open" onClick={onOpenReport}>
        Open session report
      </button>
    </section>
  );
}

export function HomeScreen({
  onNewGame,
  focusHeading = false,
  paused,
  onResume,
  onStatistics,
  onSettings,
  lastSession,
  onOpenReport,
  firstUse,
  updatedTo,
}: HomeScreenProps): React.JSX.Element {
  const heading = useHeadingFocus(focusHeading);
  return (
    <main className="screen">
      <header className="home-header">
        <img src={logoUrl} alt="" width={64} height={64} />
        <h1 ref={heading}>TLH Trainer</h1>
      </header>
      {updatedTo != null && (
        <p className="home-update" role="status">
          {updateNoticeText(updatedTo)}
        </p>
      )}
      <div className="home-body">
        <nav
          aria-label="Main menu"
          className="home-menu"
          data-paused={paused === undefined ? 'loading' : paused === null ? 'none' : 'shown'}
        >
          <button type="button" className="menu-primary" onClick={onNewGame}>
            <span className="menu-title">New game</span>
            <span className="menu-subtitle">Set up a cash game or sit-and-go</span>
          </button>
          {paused != null && (
            <button type="button" className="menu-secondary" onClick={onResume}>
              <span className="menu-title">Resume session</span>
              <span className="menu-subtitle">{paused.summary}</span>
            </button>
          )}
          {onStatistics && (
            <button type="button" className="menu-secondary" onClick={onStatistics}>
              <span className="menu-title">Statistics</span>
              <span className="menu-subtitle">Your progress across sessions</span>
            </button>
          )}
          {onSettings && (
            <button type="button" className="menu-secondary" onClick={onSettings}>
              <span className="menu-title">Settings</span>
              <span className="menu-subtitle">Speed, display, reset data</span>
            </button>
          )}
        </nav>
        {lastSession != null ? (
          <LastSession snapshot={lastSession} onOpenReport={onOpenReport} />
        ) : (
          firstUse === true && <p className="home-first-use">{FIRST_USE_MESSAGE}</p>
        )}
      </div>
    </main>
  );
}
