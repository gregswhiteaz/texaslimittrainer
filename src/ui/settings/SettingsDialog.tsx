import { useLayoutEffect, useRef } from 'react';
import type { Settings } from '../../table/settings';
import { SettingsContent } from './SettingsScreen';

/** What App gives the Table for its Settings overlay (TASK-12.3 D-5). */
export interface SettingsOverlayOptions {
  readonly settings: Settings | undefined;
  readonly saveFailed: boolean;
  readonly onSettingsChange: (settings: Settings) => void;
  /** Called each time the overlay opens (App clears saveFailed, A-5). */
  readonly onOpen: () => void;
  /** TASK-12.9: shows the storage warning in Your data. */
  readonly storageWarning?: boolean;
  /** TASK-12.4: deletes all stored data; resolves once done (App then shows Home), rejects on failure. */
  readonly onResetAll?: () => Promise<void>;
}

export interface SettingsDialogProps {
  readonly settings: Settings | undefined;
  readonly saveFailed: boolean;
  readonly onSettingsChange: (settings: Settings) => void;
  /** Any close: the close control or Escape. Safe to call twice (the close event may follow the control). */
  readonly onClose: () => void;
  readonly version?: string;
  readonly storageWarning?: boolean;
  readonly onResetAll?: () => Promise<void>;
}

/** Tab from the last control goes to the first and Shift+Tab from the first to the last (TASK-12.3). */
function wrapTab(event: React.KeyboardEvent<HTMLDialogElement>): void {
  if (event.key !== 'Tab') return;
  const tabbables = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled)',
    ),
  );
  const first = tabbables[0];
  const last = tabbables[tabbables.length - 1];
  if (first === undefined || last === undefined) return;
  const [from, to] = event.shiftKey ? [first, last] : [last, first];
  if (document.activeElement !== from) return;
  event.preventDefault();
  to.focus();
}

/** TASK-12.3: the Settings content in a modal dialog over the Table. The close control is focused (A-1);
 *  Escape closes like it; the Table returns focus to its Settings control. */
export function SettingsDialog({
  settings,
  saveFailed,
  onSettingsChange,
  onClose,
  version,
  storageWarning = false,
  onResetAll,
}: SettingsDialogProps): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element !== null && !element.open) element.showModal();
    close.current?.focus();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="settings-dialog"
      aria-labelledby="settings-dialog-heading"
      onClose={onClose}
      onKeyDown={wrapTab}
    >
      <div className="settings-dialog-header">
        <h2 id="settings-dialog-heading">Settings</h2>
        <button
          ref={close}
          type="button"
          className="settings-dialog-close"
          onClick={() => {
            // Closed here rather than from the close event, which a browser may deliver a task or more later:
            // play resumes and focus returns at the click.
            dialog.current?.close();
            onClose();
          }}
        >
          Close
        </button>
      </div>
      {saveFailed && (
        <p role="alert" className="settings-error">
          Your change could not be saved, so the setting is unchanged.
        </p>
      )}
      <SettingsContent
        settings={settings}
        onSettingsChange={onSettingsChange}
        version={version}
        headingLevel={3}
        storageWarning={storageWarning}
        onResetAll={onResetAll}
      />
    </dialog>
  );
}
