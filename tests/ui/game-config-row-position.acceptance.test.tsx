import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LINE_UP_PRESETS } from '../../src/bots/lineup';
import {
  configForLineUp,
  configWithSeating,
  DEFAULT_SESSION_CONFIG,
  drawSeating,
  TABLE_SIZES,
  type BotStyle,
  type SessionConfig,
} from '../../src/table/session';
import { GameConfigScreen } from '../../src/ui/config/GameConfigScreen';

const seatRows = (html: string): string[][] =>
  [...html.matchAll(/<li>(.*?)<\/li>/g)].map(([, row = '']) =>
    [
      ...row.matchAll(/<span[^>]*>(.*?)<\/span>/g),
      ...row.matchAll(/<option[^>]*selected=""[^>]*>(.*?)<\/option>/g),
    ].map(([, cell = '']) => cell),
  );
const STYLE_VALUES: Record<string, BotStyle> = {
  'Tight-aggressive': 'TAG',
  'Calling station': 'Calling station',
  Maniac: 'Maniac',
  Rock: 'Rock',
};

const renderRows = (config: SessionConfig): string[][] =>
  seatRows(
    renderToString(
      <GameConfigScreen config={config} onStart={() => undefined} onCancel={() => undefined} />,
    ).replace(/<!-- -->/g, ''),
  );

/** The bots walking clockwise from the seat after the user, computed independently of botsClockwise. */
const clockwiseFromUser = (config: SessionConfig) =>
  Array.from({ length: config.players - 1 }, (_, i) => {
    const seat = ((config.userSeat - 1 + i + 1) % config.players) + 1;
    return config.seats.find((s) => s.seat === seat);
  });

describe('Game Config row position acceptance', () => {
  it('bot rows are labelled by clockwise position from the user', () => {
    for (const n of TABLE_SIZES) {
      for (const preset of LINE_UP_PRESETS) {
        const config = configForLineUp(DEFAULT_SESSION_CONFIG, n, preset);
        const rows = renderRows(config);
        const bots = rows.slice(0, -1);

        expect(bots.map((r) => r[0])).toEqual(
          Array.from({ length: n - 1 }, (_, i) => `Seat ${i + 1}`),
        );
        expect(bots.map((r) => r[1])).toEqual(clockwiseFromUser(config).map((s) => s?.name));
        expect(rows.at(-1)).toEqual(['You', 'Seat chosen at random each session']);
      }
    }

    const sixMax = renderRows(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed')).slice(0, -1);
    expect(sixMax.map((r) => `${r[0]} ${r[1]}`)).toEqual([
      'Seat 1 Ava',
      'Seat 2 Ben',
      'Seat 3 Cal',
      'Seat 4 Dee',
      'Seat 5 Eli',
    ]);
    expect(sixMax.some((r) => r[0] === 'Seat 6')).toBe(false);
  });

  it('row k is the k-th bot clockwise from the user after any seating draw', () => {
    for (const n of TABLE_SIZES) {
      for (const preset of LINE_UP_PRESETS) {
        const config = configForLineUp(DEFAULT_SESSION_CONFIG, n, preset);
        const bots = renderRows(config).slice(0, -1);
        expect(bots).toHaveLength(n - 1);
        for (let a = 0; a < n; a++) {
          for (let b = 0; b < n; b++) {
            const words = [a, b];
            const t = configWithSeating(
              config,
              drawSeating(config, () => words.shift() as number),
            );
            bots.forEach(([, name, style = ''], i) => {
              const k = i + 1;
              const seat = t.seats.find((s) => s.seat === ((t.userSeat - 1 + k) % n) + 1);
              expect(seat?.name).toBe(name);
              expect(seat?.style).toBe(STYLE_VALUES[style]);
            });
          }
        }
      }
    }
  });
});
