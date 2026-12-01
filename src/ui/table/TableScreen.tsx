import type { SessionConfig } from '../../table/session';
import type { SettingsOverlayOptions } from '../settings/SettingsDialog';
import { useHeadingFocus } from '../useHeadingFocus';
import { Table } from './Table';
import type { ResumedSession } from './useTableSession';

/** Seats `config`, or continues `resume` (D-4). */
export function TableScreen({
  config,
  resume,
  onLeave,
  onHome,
  autoOpenReview,
  showOpponentStyles,
  botBanter,
  logCollapsed,
  onLogCollapsedChange,
  settingsOverlay,
}: {
  readonly config?: SessionConfig;
  readonly resume?: ResumedSession;
  readonly onLeave?: (sessionId: string) => void;
  readonly onHome?: () => void;
  /** REQ-050.2: open the review by itself after a reviewed hand (default on). */
  readonly autoOpenReview?: boolean;
  /** REQ-050.3: style labels on bot seats (default on). */
  readonly showOpponentStyles?: boolean;
  /** REQ-071.5: bot speech bubbles (default on). */
  readonly botBanter?: boolean;
  /** The action log's collapsed state (TASK-4.3). */
  readonly logCollapsed?: boolean;
  readonly onLogCollapsedChange?: (collapsed: boolean) => void;
  /** The header Settings control and its overlay (TASK-12.3); absent: no Settings control. */
  readonly settingsOverlay?: SettingsOverlayOptions;
}): React.JSX.Element {
  const heading = useHeadingFocus(true);
  return (
    <main className="table-screen">
      <h1 ref={heading}>TLH Trainer</h1>
      <Table
        config={config}
        resume={resume}
        onLeave={onLeave}
        onHome={onHome}
        autoOpenReview={autoOpenReview}
        showOpponentStyles={showOpponentStyles}
        botBanter={botBanter}
        logCollapsed={logCollapsed}
        onLogCollapsedChange={onLogCollapsedChange}
        settingsOverlay={settingsOverlay}
      />
    </main>
  );
}
