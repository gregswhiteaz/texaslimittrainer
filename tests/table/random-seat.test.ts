import { describe, expect, it } from 'vitest';
import { LINE_UP_PRESETS } from '../../src/bots/lineup';
import {
  assertSessionConfig,
  configForLineUp,
  configForPlayers,
  configWithSeating,
  DEFAULT_SESSION_CONFIG,
  drawSeating,
  TABLE_SIZES,
  uniformIndex,
} from '../../src/table/session';

/** A word source over `words` that records how many it handed out. */
function source(words: readonly number[]): { next: () => number; used: () => number } {
  let i = 0;
  return {
    next: () => {
      if (i >= words.length) throw new Error('word source exhausted');
      return words[i++] as number;
    },
    used: () => i,
  };
}

const limitOf = (n: number): number => Math.floor(2 ** 32 / n) * n;
const lineUp = (n: number) => configForLineUp(DEFAULT_SESSION_CONFIG, n, 'Mixed');

describe('random seat', () => {
  it('uniformIndex rejects only the top remainder and seating rotates the line-up around the drawn seat', () => {
    // Exactness: every residue class appears equally often, and only words at or above limit are rejected.
    for (let n = 2; n <= 10; n++) {
      const words = source(Array.from({ length: 12 * n }, (_, w) => w));
      const results = Array.from({ length: 12 * n }, () => uniformIndex(n, words.next));
      const counts = Array.from({ length: n }, (_, r) => results.filter((x) => x === r).length);
      expect(counts).toEqual(new Array<number>(n).fill(12));

      const limit = limitOf(n);
      expect(uniformIndex(n, source([limit - 1]).next)).toBe((limit - 1) % n);
      if (limit < 2 ** 32) {
        const rejected = source([limit, 7]);
        expect(uniformIndex(n, rejected.next)).toBe(7 % n);
        expect(rejected.used()).toBe(2);
      }
    }
    expect(limitOf(6)).toBe(4294967292);
    expect(limitOf(10)).toBe(4294967290);
    expect(limitOf(3)).toBe(4294967295);
    expect(uniformIndex(6, source([4294967291]).next)).toBe(5);
    for (const n of [2, 4, 8])
      expect(uniformIndex(n, source([4294967295]).next)).toBe(4294967295 % n);

    // Bad words and ranges.
    for (const w of [-1, 1.5, 4294967296, NaN]) {
      expect(() => uniformIndex(6, () => w)).toThrow(
        new RangeError(`Random word out of range: ${String(w)}`),
      );
    }
    for (const n of [0, 1.5, 2 ** 32 + 1]) {
      expect(() => uniformIndex(n, () => 0)).toThrow(
        new RangeError('Index range must be a whole number from 1 to 2^32'),
      );
    }

    // drawSeating worked examples (§5).
    const examples: [number, number[], number, number, number][] = [
      [6, [0, 0], 5, 6, 2],
      [6, [5, 3], 4, 2, 2],
      [2, [1, 0], 1, 2, 2],
      [10, [9, 9], 4, 4, 2],
      [6, [4294967295, 4294967292, 11, 0], 4, 5, 4],
    ];
    for (const [n, words, userSeat, button, used] of examples) {
      const s = source(words);
      expect(drawSeating(lineUp(n), s.next)).toEqual({ userSeat, button });
      expect(s.used()).toBe(used);
    }

    // The n = 6 rotation.
    const six = lineUp(6);
    const rotated = configWithSeating(six, { userSeat: 4, button: 2 });
    expect(rotated.seats.map((s) => [s.seat, s.name, s.kind, s.style])).toEqual([
      [1, 'Cal', 'bot', 'Maniac'],
      [2, 'Dee', 'bot', 'Rock'],
      [3, 'Eli', 'bot', 'TAG'],
      [4, 'You', 'user', null],
      [5, 'Ava', 'bot', 'TAG'],
      [6, 'Ben', 'bot', 'Calling station'],
    ]);
    expect(rotated).toMatchObject({
      gameType: six.gameType,
      players: 6,
      lineUp: 'Mixed',
      speed: six.speed,
      userSeat: 4,
      button: 2,
    });

    // Every preset, size and user seat keeps the line-up name and a valid config; identity is a no-op.
    for (const preset of LINE_UP_PRESETS) {
      for (const n of TABLE_SIZES) {
        const c = configForLineUp(DEFAULT_SESSION_CONFIG, n, preset);
        expect(configWithSeating(c, { userSeat: c.userSeat, button: c.button })).toEqual(c);
        for (let userSeat = 1; userSeat <= n; userSeat++) {
          const seated = configWithSeating(c, { userSeat, button: (userSeat % n) + 1 });
          expect(seated.lineUp).toBe(preset);
          expect(() => assertSessionConfig(seated)).not.toThrow();
        }
      }
    }

    // Bad seat lists and seats.
    expect(() =>
      configWithSeating(
        { ...six, seats: six.seats.map((s) => ({ ...s, seat: s.seat + 1 })) },
        { userSeat: 4, button: 2 },
      ),
    ).toThrow(new RangeError('Seats must be numbered 1 to the table size in ascending order'));
    for (const seating of [
      { userSeat: 0, button: 2 },
      { userSeat: 7, button: 2 },
      { userSeat: 4, button: 0 },
      { userSeat: 4, button: 7 },
    ]) {
      expect(() => configWithSeating(six, seating)).toThrow(
        new RangeError('Seat must be a whole number from 1 to the table size'),
      );
    }

    // Words 0, 0 give today's seating at every size.
    for (const n of TABLE_SIZES) {
      const c = lineUp(n);
      const seating = drawSeating(c, source([0, 0]).next);
      const today = configForPlayers(DEFAULT_SESSION_CONFIG, n);
      expect(seating).toEqual({ userSeat: Math.min(5, n), button: (Math.min(5, n) % n) + 1 });
      expect(seating).toEqual({ userSeat: today.userSeat, button: today.button });
      expect(configWithSeating(c, seating)).toEqual(c);
    }
  });
});
