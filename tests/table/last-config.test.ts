import { describe, expect, it } from 'vitest';
import { LINE_UP_PRESETS } from '../../src/bots/lineup';
import {
  configPrefill,
  lastConfigOf,
  parseLastConfig,
  type LastConfig,
} from '../../src/table/last-config';
import {
  BOT_STYLES,
  botsClockwise,
  CASH_STAKES,
  configForGameType,
  configForLineUp,
  configWithSeatStyle,
  configWithSeatStyles,
  DEFAULT_SESSION_CONFIG,
  TABLE_SIZES,
  type BotStyle,
  type Stake,
} from '../../src/table/session';

// TASK-2.10 SPEC-08: the last-configuration record and the Game Config pre-fill built from it.

const AC1: LastConfig = {
  gameType: 'cash',
  players: 9,
  stake: { smallBet: 10, bigBet: 20 },
  preset: 'Tough',
  styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG', 'TAG'],
};

const ac1Config = () =>
  configForGameType(
    configWithSeatStyle(configForLineUp(DEFAULT_SESSION_CONFIG, 9, 'Tough'), 'Tough', 2, 'Rock'),
    'cash',
    CASH_STAKES[4] as Stake,
  );

const invalid = (field: string) => new RangeError(`Invalid last configuration: ${field}`);

describe('last configuration (TASK-2.10)', () => {
  it('last config is built, parsed and turned into the game config pre-fill', () => {
    // lastConfigOf: styles in botsClockwise order, a plain stake copy, JSON round trip.
    const config = ac1Config();
    const last = lastConfigOf(config, 'Tough');
    expect(last).toEqual(AC1);
    expect(Object.isFrozen(last.stake)).toBe(false);
    expect(last.stake).not.toBe(CASH_STAKES[4]);
    expect(JSON.parse(JSON.stringify(last))).toEqual(last);
    const sng = lastConfigOf(
      configForGameType(config, 'sit-and-go', DEFAULT_SESSION_CONFIG.stake),
      'Tough',
    );
    expect('stake' in sng).toBe(false);

    // Round trip for every size × preset × game type.
    for (const players of TABLE_SIZES) {
      for (const preset of LINE_UP_PRESETS) {
        for (const gameType of ['cash', 'sit-and-go'] as const) {
          const c = configForGameType(
            configForLineUp(DEFAULT_SESSION_CONFIG, players, preset),
            gameType,
            DEFAULT_SESSION_CONFIG.stake,
          );
          const record = lastConfigOf(c, preset);
          expect(parseLastConfig(record)).toEqual(record);
        }
      }
    }

    // parseLastConfig rejects unusable records by field.
    const cases: [unknown, string][] = [
      [null, 'lastConfig'],
      [[], 'lastConfig'],
      ['x', 'lastConfig'],
      [{ ...AC1, gameType: 'ring' }, 'gameType'],
      [{ ...AC1, players: 1 }, 'players'],
      [{ ...AC1, players: 11 }, 'players'],
      [{ ...AC1, players: 6.5 }, 'players'],
      [{ ...AC1, players: '6' }, 'players'],
      [{ ...AC1, preset: 'Custom' }, 'preset'],
      [{ ...AC1, styles: ['TAG'] }, 'styles'],
      [{ ...AC1, styles: 'TAG' }, 'styles'],
      [{ ...AC1, styles: [...AC1.styles.slice(1), 'Random'] }, 'styles'],
      // Sparse arrays of the right length: every() skips holes, so each index must be checked.
      [{ ...AC1, styles: new Array(AC1.styles.length) }, 'styles'],
    ];
    for (const [value, field] of cases) {
      expect(() => parseLastConfig(value)).toThrow(invalid(field));
    }
    const parsedSng = parseLastConfig({
      gameType: 'sit-and-go',
      players: 4,
      stake: { smallBet: 10, bigBet: 20 },
      preset: 'Soft',
      styles: ['Calling station', 'Rock', 'Calling station'],
    });
    expect('stake' in parsedSng).toBe(false);
    expect(parseLastConfig({ ...AC1, extra: 1 })).toEqual(AC1);
    expect(parseLastConfig(AC1)).not.toBe(AC1);
    expect(parseLastConfig(AC1).stake).toBe(CASH_STAKES[4]);

    // configPrefill.
    expect(configPrefill(DEFAULT_SESSION_CONFIG, null)).toEqual({
      gameType: 'cash',
      players: 6,
      stake: { smallBet: 4, bigBet: 8 },
      preset: 'Mixed',
      edits: {},
    });
    expect(
      configPrefill(
        configForGameType(DEFAULT_SESSION_CONFIG, 'sit-and-go', DEFAULT_SESSION_CONFIG.stake),
        null,
      ).stake,
    ).toEqual({ smallBet: 4, bigBet: 8 });
    expect(configPrefill(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Soft'), null).preset).toBe(
      'Soft',
    );
    const prefill = configPrefill(DEFAULT_SESSION_CONFIG, AC1);
    expect(prefill).toEqual({
      gameType: 'cash',
      players: 9,
      stake: { smallBet: 10, bigBet: 20 },
      preset: 'Tough',
      edits: { 2: 'Rock' },
    });
    expect(configPrefill(DEFAULT_SESSION_CONFIG, { ...AC1, gameType: 'sit-and-go' }).stake).toEqual(
      DEFAULT_SESSION_CONFIG.stake,
    );
    const plain = lastConfigOf(configForLineUp(DEFAULT_SESSION_CONFIG, 7, 'Soft'), 'Soft');
    expect(configPrefill(DEFAULT_SESSION_CONFIG, plain).edits).toEqual({});

    // The pre-filled screen state seats exactly the stored styles, for every size × preset.
    let word = 7;
    for (const players of TABLE_SIZES) {
      for (const preset of LINE_UP_PRESETS) {
        const styles = Array.from({ length: players - 1 }, (): BotStyle => {
          word = (word * 31 + 11) % 97;
          return BOT_STYLES[word % BOT_STYLES.length] as BotStyle;
        });
        const last: LastConfig = {
          gameType: 'cash',
          players,
          stake: DEFAULT_SESSION_CONFIG.stake,
          preset,
          styles,
        };
        const p = configPrefill(DEFAULT_SESSION_CONFIG, last);
        const seated = configWithSeatStyles(
          configForLineUp(DEFAULT_SESSION_CONFIG, p.players, p.preset),
          p.preset,
          p.edits,
        );
        expect(botsClockwise(seated).map((s) => s.style)).toEqual(styles);
      }
    }
  });
});
