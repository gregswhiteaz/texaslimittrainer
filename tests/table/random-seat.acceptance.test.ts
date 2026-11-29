import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import { Xoshiro128 } from '../../src/engine/seeded-random';
import {
  configForLineUp,
  configWithSeating,
  DEFAULT_SESSION_CONFIG,
  dealHand,
  drawSeating,
  seatSession,
  type Seating,
  type SessionConfig,
} from '../../src/table/session';
import { tableView } from '../../src/table/table-view';

// A-1: one literal seed for all 1,000-start tabulations; chosen because its draws meet the ±3 pp fit at
// 2, 6 and 10 players. Exact uniformity is proven seed-free in random-seat.test.ts.
const SEED = 1;
const STARTS = 1000;
const SIZES = [2, 6, 10];

function tabulate(n: number): { config: SessionConfig; draws: Seating[] } {
  const config = configForLineUp(DEFAULT_SESSION_CONFIG, n, 'Mixed');
  const rng = new Xoshiro128(SEED);
  const draws = Array.from({ length: STARTS }, () => drawSeating(config, () => rng.nextUint32()));
  return { config, draws };
}

function expectFit(seats: readonly number[], n: number): void {
  const counts = new Map<number, number>();
  for (const seat of seats) counts.set(seat, (counts.get(seat) ?? 0) + 1);
  expect([...counts.keys()].sort((a, b) => a - b)).toEqual(
    Array.from({ length: n }, (_, i) => i + 1),
  );
  expect([...counts.values()].reduce((a, b) => a + b, 0)).toBe(STARTS);
  for (const count of counts.values()) {
    expect(Math.abs(count / STARTS - 1 / n)).toBeLessThanOrEqual(0.03);
  }
}

describe('random seat acceptance', () => {
  it('1000 seeded session starts seat the user at every seat 1/n of the time within 3 points', () => {
    for (const n of SIZES) {
      const { config, draws } = tabulate(n);
      expectFit(
        draws.map((s) => s.userSeat),
        n,
      );
      for (const s of draws) {
        const users = configWithSeating(config, s).seats.filter((seat) => seat.kind === 'user');
        expect(users.map((u) => u.seat)).toEqual([s.userSeat]);
      }
    }
  });

  it('1000 seeded session starts put the button on every seat 1/n of the time within 3 points', () => {
    for (const n of SIZES) {
      expectFit(
        tabulate(n).draws.map((s) => s.button),
        n,
      );
    }
  });

  it('a 6-player start drawn at seat 4 with the button on 2 posts blinds from seats 3 and 4', () => {
    const config = configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed');
    const words = [5, 3];
    const seated = configWithSeating(
      config,
      drawSeating(config, () => words.shift() as number),
    );

    expect(seated.userSeat).toBe(4);
    expect(seated.button).toBe(2);
    expect(seated.lineUp).toBe('Mixed');
    expect(seated.seats.map((s) => [s.seat, s.name, s.style])).toEqual([
      [1, 'Cal', 'Maniac'],
      [2, 'Dee', 'Rock'],
      [3, 'Eli', 'TAG'],
      [4, 'You', null],
      [5, 'Ava', 'TAG'],
      [6, 'Ben', 'Calling station'],
    ]);

    const table = dealHand(seatSession(seated), replayCodeFromWords([1, 2, 3, 4]));
    const hand = table.hand;
    expect(hand?.button).toBe(2);
    expect(hand?.actions.slice(0, 2).map((a) => [a.seat, a.type, a.amount])).toEqual([
      [3, 'small-blind', 2],
      [4, 'big-blind', 4],
    ]);
    const view = tableView(table);
    const user = view.seats.find((s) => s.isUser);
    expect(user?.seat).toBe(4);
    expect(user?.position).toBe('Big blind');
    expect(user?.slot).toBeNull();
    expect(view.seats.filter((s) => s.isButton).map((s) => s.seat)).toEqual([2]);
  });
});
