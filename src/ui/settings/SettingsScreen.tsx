import { SPEEDS } from '../../table/session';
import { DEFAULT_SETTINGS, type DefaultSpeed, type Settings } from '../../table/settings';
import { APP_VERSION, versionText } from '../app-version';
import type { DeckColours } from '../cards/card-art';
import { SPEED_LABELS } from '../speed-labels';
import { useHeadingFocus } from '../useHeadingFocus';

// TASK-12.1: the Settings screen. Later stories add the controls (TASK-12.2, 12.4-12.9).

export interface SettingsScreenProps {
  readonly onHome: () => void;
  /** The version shown; defaults to the build's version. */
  readonly version?: string;
  /** The current settings; undefined while they are being read (controls disabled). */
  readonly settings?: Settings;
  /** Called with the whole new settings record when a control changes. */
  readonly onSettingsChange?: (settings: Settings) => void;
  /** TASK-12.11: the latest change could not be saved; shows a message after the header. */
  readonly saveFailed?: boolean;
  /** TASK-12.9: shows the storage warning in Your data. */
  readonly storageWarning?: boolean;
}

/** TASK-12.9: whether Settings warns that the browser can clear history. `recorded` is the
 *  readPersistentStorage() result: undefined = not read yet (no warning), true = granted (no warning),
 *  false = not granted, null = nothing valid recorded or the read failed (warning, A-1). */
export function showsStorageWarning(recorded: boolean | null | undefined): boolean {
  return recorded === false || recorded === null;
}

/** The record after the toggle changes; undefined (no change) while settings are still loading. */
export function withOpponentStyles(
  settings: Settings | undefined,
  showOpponentStyles: boolean,
): Settings | undefined {
  return settings && { ...settings, showOpponentStyles };
}

/** The record after the Bot banter toggle changes; undefined (no change) while settings are still loading. */
export function withBotBanter(
  settings: Settings | undefined,
  botBanter: boolean,
): Settings | undefined {
  return settings && { ...settings, botBanter };
}

/** The record after the auto-open toggle changes; undefined (no change) while settings are still loading. */
export function withAutoOpenReview(
  settings: Settings | undefined,
  autoOpenReview: boolean,
): Settings | undefined {
  return settings && { ...settings, autoOpenReview };
}

/** The record after Default speed changes; undefined (no change) while settings are still loading. */
export function withDefaultSpeed(
  settings: Settings | undefined,
  defaultSpeed: DefaultSpeed,
): Settings | undefined {
  return settings && { ...settings, defaultSpeed };
}

/** The deck mode the saved settings ask for; two-colour while settings are still loading. */
export function deckColoursOf(settings: Settings | undefined): DeckColours {
  return (settings ?? DEFAULT_SETTINGS).fourColourDeck ? 'four-colour' : 'two-colour';
}

/** The record after Deck colours changes; undefined (no change) while settings are still loading. */
export function withDeckColours(
  settings: Settings | undefined,
  deck: DeckColours,
): Settings | undefined {
  return settings && { ...settings, fourColourDeck: deck === 'four-colour' };
}

const DECK_COLOURS = [
  ['two-colour', 'Two-colour'],
  ['four-colour', 'Four-colour'],
] as const;

export interface SettingsContentProps {
  /** undefined while loading: controls disabled. */
  readonly settings?: Settings;
  readonly onSettingsChange?: (settings: Settings) => void;
  /** The version shown; defaults to the build's version. */
  readonly version?: string;
  /** Section heading level: 2 on the screen (default), 3 in the Table's overlay (TASK-12.3 A-2). */
  readonly headingLevel?: 2 | 3;
  /** TASK-12.9: persistent storage is not granted or unknown; shows the warning in Your data. */
  readonly storageWarning?: boolean;
}

/** The Play, Display and Your data sections and the version line, in that order (TASK-12.3). */
export function SettingsContent({
  settings,
  onSettingsChange,
  version = APP_VERSION,
  headingLevel = 2,
  storageWarning = false,
}: SettingsContentProps): React.JSX.Element {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  return (
    <>
      <section className="settings-section" aria-labelledby="settings-play">
        <Heading id="settings-play">Play</Heading>
        <fieldset className="settings-choice">
          <legend>Default speed</legend>
          {SPEEDS.map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="default-speed"
                value={value}
                checked={(settings ?? DEFAULT_SETTINGS).defaultSpeed === value}
                disabled={settings === undefined || onSettingsChange === undefined}
                onChange={() => {
                  const next = withDefaultSpeed(settings, value);
                  if (next !== undefined) onSettingsChange?.(next);
                }}
              />
              {SPEED_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={(settings ?? DEFAULT_SETTINGS).autoOpenReview}
            disabled={settings === undefined || onSettingsChange === undefined}
            onChange={(e) => {
              const next = withAutoOpenReview(settings, e.currentTarget.checked);
              if (next !== undefined) onSettingsChange?.(next);
            }}
          />
          Open the hand review panel after every hand
        </label>
      </section>
      <section className="settings-section" aria-labelledby="settings-display">
        <Heading id="settings-display">Display</Heading>
        <fieldset className="settings-choice">
          <legend>Deck colours</legend>
          {DECK_COLOURS.map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="deck-colours"
                value={value}
                checked={deckColoursOf(settings) === value}
                disabled={settings === undefined || onSettingsChange === undefined}
                onChange={() => {
                  const next = withDeckColours(settings, value);
                  if (next !== undefined) onSettingsChange?.(next);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={(settings ?? DEFAULT_SETTINGS).showOpponentStyles}
            disabled={settings === undefined || onSettingsChange === undefined}
            onChange={(e) => {
              const next = withOpponentStyles(settings, e.currentTarget.checked);
              if (next !== undefined) onSettingsChange?.(next);
            }}
          />
          Show opponent styles at the table
        </label>
        <label className="settings-toggle">
          <input
            type="checkbox"
            checked={(settings ?? DEFAULT_SETTINGS).botBanter}
            disabled={settings === undefined || onSettingsChange === undefined}
            onChange={(e) => {
              const next = withBotBanter(settings, e.currentTarget.checked);
              if (next !== undefined) onSettingsChange?.(next);
            }}
          />
          Bot banter
        </label>
      </section>
      <section className="settings-section" aria-labelledby="settings-data">
        <Heading id="settings-data">Your data</Heading>
        <p>
          Hands, sessions and statistics are stored only in this browser. Clearing browser data
          deletes them, and there is no backup in this version.
        </p>
        {storageWarning && (
          <p className="settings-storage-warning">
            This browser can clear your history if it runs low on storage.
          </p>
        )}
      </section>
      <p className="settings-version">{versionText(version)}</p>
    </>
  );
}

export function SettingsScreen({
  onHome,
  version = APP_VERSION,
  settings,
  onSettingsChange,
  saveFailed = false,
  storageWarning = false,
}: SettingsScreenProps): React.JSX.Element {
  const heading = useHeadingFocus(true);
  return (
    <main className="screen settings-screen">
      <header className="settings-header">
        <h1 ref={heading}>Settings</h1>
        <button type="button" className="link-button" onClick={onHome}>
          ← Home
        </button>
      </header>
      {saveFailed && (
        <p role="alert" className="settings-error">
          Your change could not be saved, so the setting is unchanged.
        </p>
      )}
      <SettingsContent
        settings={settings}
        onSettingsChange={onSettingsChange}
        version={version}
        storageWarning={storageWarning}
      />
    </main>
  );
}
