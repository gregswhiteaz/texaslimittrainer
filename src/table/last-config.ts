import { LINE_UP_PRESETS, type LineUpPreset } from '../bots/lineup';
import {
  BOT_STYLES,
  botsClockwise,
  CASH_STAKES,
  configForLineUp,
  DEFAULT_SESSION_CONFIG,
  TABLE_SIZES,
  type BotStyle,
  type GameType,
  type SessionConfig,
  type Stake,
} from './session';

/** REQ-012.1: the choices of the most recently started session (TASK-2.10 D-1). */
export interface LastConfig {
  readonly gameType: GameType;
  /** In TABLE_SIZES. */
  readonly players: number;
  /** Present only for a cash game; a CASH_STAKES member after parseLastConfig. */
  readonly stake?: Stake;
  readonly preset: LineUpPreset;
  /** One style per bot, length players - 1, in botsClockwise (Opponents-row) order (A-4). */
  readonly styles: readonly BotStyle[];
}

/** Game Config's initial state. */
export interface ConfigPrefill {
  readonly gameType: GameType;
  readonly players: number;
  /** The (possibly hidden) cash stake. */
  readonly stake: Stake;
  readonly preset: LineUpPreset;
  /** Table seat -> style, only for rows that differ from the preset. */
  readonly edits: Readonly<Record<number, BotStyle>>;
}

/** The META_STORE key of the last-configuration record. */
export const LAST_CONFIG_KEY = 'lastConfig';

export interface LastConfigReader {
  /** null when no record is stored; rejects with parseLastConfig's RangeError on an unusable one. */
  readLastConfig(): Promise<LastConfig | null>;
}
export interface LastConfigWriter {
  writeLastConfig(last: LastConfig): Promise<void>;
}

const GAME_TYPES: readonly GameType[] = ['cash', 'sit-and-go'];

const isPreset = (value: unknown): value is LineUpPreset =>
  (LINE_UP_PRESETS as readonly unknown[]).includes(value);

/** The record for a session started with `config` and the Game Config `preset`. */
export function lastConfigOf(config: SessionConfig, preset: LineUpPreset): LastConfig {
  const common = {
    gameType: config.gameType,
    players: config.players,
    preset,
    styles: botsClockwise(config).map((s) => s.style as BotStyle),
  };
  return config.gameType === 'cash'
    ? { ...common, stake: { smallBet: config.stake.smallBet, bigBet: config.stake.bigBet } }
    : common;
}

const invalid = (field: string): RangeError =>
  new RangeError(`Invalid last configuration: ${field}`);

/** A fresh, validated copy of a stored record (A-3). A cash stake outside CASH_STAKES becomes $4/$8; any other
 *  bad field throws RangeError('Invalid last configuration: <field>'). Extra fields are dropped. */
export function parseLastConfig(value: unknown): LastConfig {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw invalid('lastConfig');
  }
  const v = value as Record<string, unknown>;
  const { gameType, players, preset, styles } = v;
  if (!(GAME_TYPES as readonly unknown[]).includes(gameType)) throw invalid('gameType');
  if (!(TABLE_SIZES as readonly unknown[]).includes(players)) throw invalid('players');
  if (!isPreset(preset)) throw invalid('preset');
  if (
    !Array.isArray(styles) ||
    styles.length !== (players as number) - 1 ||
    // Array.from fills holes with undefined; every() alone skips holes in a sparse array.
    !Array.from(styles).every((s) => (BOT_STYLES as readonly unknown[]).includes(s))
  ) {
    throw invalid('styles');
  }
  const common = {
    gameType: gameType as GameType,
    players: players as number,
    preset,
    styles: [...(styles as BotStyle[])],
  };
  if (gameType !== 'cash') return common;
  const listed = (stake: unknown): Stake | undefined => {
    const raw = stake as { smallBet?: unknown; bigBet?: unknown } | null | undefined;
    return CASH_STAKES.find((s) => s.smallBet === raw?.smallBet && s.bigBet === raw?.bigBet);
  };
  // AC#6: the CASH_STAKES member itself, so no unlisted stake reaches the table.
  return { ...common, stake: listed(v.stake) ?? (listed(DEFAULT_SESSION_CONFIG.stake) as Stake) };
}

/** Game Config's initial state: from `last`, or from `config` (today's first-use behaviour) when null. */
export function configPrefill(config: SessionConfig, last: LastConfig | null): ConfigPrefill {
  if (last === null) {
    return {
      gameType: config.gameType,
      players: config.players,
      // TASK-2.4 A-7: a sit-and-go config carries no stake, so the hidden cash stake is the default.
      stake: config.gameType === 'cash' ? config.stake : DEFAULT_SESSION_CONFIG.stake,
      preset: isPreset(config.lineUp) ? config.lineUp : 'Mixed',
      edits: {},
    };
  }
  const edits: Record<number, BotStyle> = {};
  botsClockwise(configForLineUp(config, last.players, last.preset)).forEach((bot, i) => {
    const style = last.styles[i] as BotStyle;
    if (style !== bot.style) edits[bot.seat] = style;
  });
  return {
    gameType: last.gameType,
    players: last.players,
    // A-8: a sit-and-go record has no stake, so the hidden cash stake is the default.
    stake: (last.gameType === 'cash' && last.stake) || DEFAULT_SESSION_CONFIG.stake,
    preset: last.preset,
    edits,
  };
}
