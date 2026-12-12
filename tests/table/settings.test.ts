import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from '../../src/table/settings';

// TASK-12.1 (A-5, A-6): the settings record and its validation.

describe('settings', () => {
  it('parseSettings accepts valid settings and names the first bad field', () => {
    const d = DEFAULT_SETTINGS;
    expect(d).toEqual({
      defaultSpeed: 'rapid',
      autoOpenReview: true,
      showOpponentStyles: true,
      fourColourDeck: false,
      botBanter: true,
      cardBack: 'blue',
    });
    expect(Object.isFrozen(d)).toBe(true);
    expect(parseSettings(d)).toEqual(d);
    expect(parseSettings({ ...d, extra: 1 })).toEqual(d);
    expect(parseSettings({ ...d, extra: 1 })).not.toHaveProperty('extra');
    const other = {
      defaultSpeed: 'realistic',
      autoOpenReview: false,
      showOpponentStyles: false,
      fourColourDeck: true,
      botBanter: false,
      cardBack: 'logo',
    };
    expect(parseSettings(other)).toEqual(other);
    expect(parseSettings({ ...d, cardBack: 'logo' }).cardBack).toBe('logo');
    expect(parseSettings({ ...d, cardBack: 'green' })).toEqual({ ...d, cardBack: 'green' });
    expect(parseSettings({ ...d, cardBack: 'red' })).toEqual({ ...d, cardBack: 'red' });

    const missingReview: Record<string, unknown> = { ...d };
    delete missingReview.autoOpenReview;
    const rows: [unknown, string][] = [
      [null, 'settings'],
      [[], 'settings'],
      ['settings', 'settings'],
      [{ ...d, defaultSpeed: 'fast' }, 'defaultSpeed'],
      [missingReview, 'autoOpenReview'],
      [{ ...d, showOpponentStyles: 1 }, 'showOpponentStyles'],
      [{ ...d, fourColourDeck: 'no' }, 'fourColourDeck'],
      [{ ...d, botBanter: undefined }, 'botBanter'],
      [{ ...d, defaultSpeed: 'fast', botBanter: 'yes' }, 'defaultSpeed'],
      ...['GREEN', 'purple', 'Blue', '', null, 1, true].map((cardBack): [unknown, string] => [
        { ...d, cardBack },
        'cardBack',
      ]),
      [{ ...d, defaultSpeed: 'fast', cardBack: 'purple' }, 'defaultSpeed'],
    ];
    for (const [value, field] of rows) {
      expect(() => parseSettings(value), field).toThrow(
        new RangeError(`Invalid settings: ${field}`),
      );
    }
  });

  // TASK-14.3 (REQ-101.6, A-1): a record saved before the card back existed.
  it('parseSettings reads a missing cardBack as blue and keeps every other value', () => {
    const olds = [
      {
        defaultSpeed: 'realistic',
        autoOpenReview: false,
        showOpponentStyles: true,
        fourColourDeck: true,
        botBanter: true,
      },
      {
        defaultSpeed: 'rapid',
        autoOpenReview: true,
        showOpponentStyles: false,
        fourColourDeck: false,
        botBanter: false,
      },
    ];
    for (const old of olds) {
      expect(parseSettings(old)).toStrictEqual({ ...old, cardBack: 'blue' });
      expect(parseSettings({ ...old, cardBack: undefined })).toStrictEqual({
        ...old,
        cardBack: 'blue',
      });
    }
    expect(parseSettings({ ...DEFAULT_SETTINGS, cardBack: undefined })).toEqual(DEFAULT_SETTINGS);

    const old = olds[0] as Record<string, unknown>;
    for (const field of Object.keys(old)) {
      const missing = Object.fromEntries(Object.entries(old).filter(([key]) => key !== field));
      expect(() => parseSettings(missing), field).toThrow(
        new RangeError(`Invalid settings: ${field}`),
      );
    }
  });
});
