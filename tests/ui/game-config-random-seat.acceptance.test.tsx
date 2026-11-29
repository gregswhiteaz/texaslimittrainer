import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BOT_NAMES } from '../../src/bots/lineup';
import { configForLineUp, DEFAULT_SESSION_CONFIG } from '../../src/table/session';
import { GameConfigScreen } from '../../src/ui/config/GameConfigScreen';

const seatRows = (html: string): string[][] =>
  [...html.matchAll(/<li>(.*?)<\/li>/g)].map(([, row = '']) =>
    [
      ...row.matchAll(/<span[^>]*>(.*?)<\/span>/g),
      ...row.matchAll(/<option[^>]*selected=""[^>]*>(.*?)<\/option>/g),
    ].map(([, cell = '']) => cell),
  );
const MIXED_LABELS = ['Tight-aggressive', 'Calling station', 'Maniac', 'Rock'];

describe('Game Config random seat acceptance', () => {
  it('the you row says the seat is chosen at random each session', () => {
    for (const n of [2, 6, 10]) {
      const config = configForLineUp(DEFAULT_SESSION_CONFIG, n, 'Mixed');
      const html = renderToString(
        <GameConfigScreen config={config} onStart={() => undefined} onCancel={() => undefined} />,
      ).replace(/<!-- -->/g, '');
      const rows = seatRows(html);
      const userSeat = Math.min(5, n);

      expect(rows.at(-1)).toEqual(['You', 'Seat chosen at random each session']);
      expect(rows.some((r) => r[0] === 'You' && r.some((cell) => /^Seat \d+$/.test(cell)))).toBe(
        false,
      );
      expect(rows.slice(0, -1)).toEqual(
        Array.from({ length: n - 1 }, (_, i) => [
          `Seat ${((userSeat + i) % n) + 1}`,
          BOT_NAMES[i],
          MIXED_LABELS[i % 4],
        ]),
      );
    }
  });
});
