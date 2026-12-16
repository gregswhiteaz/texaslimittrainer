import { describe, expect, it } from 'vitest';
import type { PlayerView, PublicPlayer } from '../../src/engine/player-view';
import { bluffSpotReport, evenlySpaced, isBluffSpot, slowBluffSpots } from './bluff-speed';

function player(seat: number, folded = false, allIn = false): PublicPlayer {
  return {
    seat,
    startingStack: 160,
    stack: allIn ? 0 : 100,
    folded,
    allIn,
    streetContribution: 0,
    totalContribution: 0,
    hasActed: false,
  };
}

function view(street: PlayerView['street'], players: PublicPlayer[]): PlayerView {
  return { seat: 2, street, players } as unknown as PlayerView;
}

describe('bluff-speed helpers', () => {
  it('isBluffSpot: flop or river with exactly 2 live opponents', () => {
    const two = [player(1), player(2), player(3), player(4, true)];
    expect(isBluffSpot(view('flop', two))).toBe(true);
    expect(isBluffSpot(view('river', two))).toBe(true);
    expect(isBluffSpot(view('river', [player(1, false, true), player(2), player(3)]))).toBe(true);
    expect(isBluffSpot(view('preflop', two))).toBe(false);
    expect(isBluffSpot(view('turn', two))).toBe(false);
    expect(isBluffSpot(view('flop', [player(1), player(2), player(3, true)]))).toBe(false);
    expect(isBluffSpot(view('river', [player(1), player(2), player(3), player(4)]))).toBe(false);
    // The viewer itself folded does not count as an opponent.
    expect(isBluffSpot(view('flop', [player(1), player(2, true), player(3)]))).toBe(true);
  });

  it('evenlySpaced takes floor(k * n / quota) and rejects too few points', () => {
    const points = Array.from({ length: 32 }, (_, k) => k);
    expect(evenlySpaced(points, 20, 'x')).toEqual(
      Array.from({ length: 20 }, (_, k) => Math.floor((k * 32) / 20)),
    );
    expect(evenlySpaced(points, 32, 'x')).toEqual(points);
    expect(() => evenlySpaced([1, 2, 3, 4, 5], 20, 'x')).toThrow(
      new RangeError('x: only 5 decision points, need 20'),
    );
  });

  it('bluffSpotReport and slowBluffSpots judge each style against the limit', () => {
    expect(bluffSpotReport('Rock', Array<number>(40).fill(0.5), 100)).toBe(
      'Rock bluff spots: p95 0.50 ms over 40 decisions (limit 100 ms)',
    );
    const maniac = [...Array<number>(37).fill(1), ...Array<number>(3).fill(150)];
    expect(
      slowBluffSpots(
        [
          { style: 'TAG', timesMs: Array<number>(40).fill(1) },
          { style: 'Maniac', timesMs: maniac },
        ],
        100,
      ),
    ).toEqual(['Maniac bluff spots: p95 150.00 ms > 100 ms']);
    const atLimit = [...Array<number>(38).fill(100), ...Array<number>(2).fill(500)];
    expect(
      slowBluffSpots(
        [
          { style: 'Calling station', timesMs: atLimit },
          { style: 'Rock', timesMs: Array<number>(40).fill(99.99) },
        ],
        100,
      ),
    ).toEqual([]);
  });
});
