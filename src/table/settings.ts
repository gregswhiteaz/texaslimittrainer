// TASK-12.1: the trainer's settings record (REQ-050), stored by src/storage/hand-store.ts. See
// docs/storage/settings.md.

import { DEFAULT_SESSION_CONFIG, type CashSessionConfig } from './session';

export type DefaultSpeed = 'rapid' | 'realistic';

export const CARD_BACKS = ['logo', 'blue', 'green', 'red'] as const;

export type CardBackSetting = (typeof CARD_BACKS)[number];

export interface Settings {
  /** REQ-050.1 */
  readonly defaultSpeed: DefaultSpeed;
  /** REQ-050.2 */
  readonly autoOpenReview: boolean;
  /** REQ-050.3 */
  readonly showOpponentStyles: boolean;
  /** REQ-050.4 */
  readonly fourColourDeck: boolean;
  /** E12-S07 */
  readonly botBanter: boolean;
  /** REQ-101 */
  readonly cardBack: CardBackSetting;
}

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  defaultSpeed: 'rapid',
  autoOpenReview: true,
  showOpponentStyles: true,
  fourColourDeck: false,
  botBanter: true,
  cardBack: 'blue',
});

export interface SettingsReader {
  /** The stored settings, or DEFAULT_SETTINGS when none are stored; rejects if the stored record is invalid. */
  readSettings(): Promise<Settings>;
}

export interface SettingsWriter {
  /** Replaces the stored settings with a validated copy of `settings`; rejects with parseSettings' RangeError or the DB error. */
  writeSettings(settings: Settings): Promise<void>;
}

const BOOLEAN_FIELDS = [
  'autoOpenReview',
  'showOpponentStyles',
  'fourColourDeck',
  'botBanter',
] as const;

/** A copy of `value`'s settings fields (a missing cardBack reads as 'blue', REQ-101.6); throws RangeError('Invalid settings: <first bad field>'). */
export function parseSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new RangeError('Invalid settings: settings');
  }
  const record = value as Record<string, unknown>;
  const { defaultSpeed } = record;
  if (defaultSpeed !== 'rapid' && defaultSpeed !== 'realistic') {
    throw new RangeError('Invalid settings: defaultSpeed');
  }
  for (const field of BOOLEAN_FIELDS) {
    if (typeof record[field] !== 'boolean') throw new RangeError(`Invalid settings: ${field}`);
  }
  const { cardBack = 'blue' } = record;
  if (!(CARD_BACKS as readonly unknown[]).includes(cardBack)) {
    throw new RangeError('Invalid settings: cardBack');
  }
  return {
    defaultSpeed,
    autoOpenReview: record.autoOpenReview as boolean,
    showOpponentStyles: record.showOpponentStyles as boolean,
    fourColourDeck: record.fourColourDeck as boolean,
    botBanter: record.botBanter as boolean,
    cardBack: cardBack as CardBackSetting,
  };
}

/** The config Game Config opens with: the session defaults at the Settings default speed (REQ-011, REQ-012.3). */
export function gameConfigDefaults(settings: Settings): CashSessionConfig {
  return { ...DEFAULT_SESSION_CONFIG, speed: settings.defaultSpeed };
}
