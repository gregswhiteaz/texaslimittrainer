// TASK-17.1: unit checks for the balanced bluff share (invalid input, river and nothing-left rules, P).
// TASK-17.2: the river test follows the river bluff share (Air and Draw together).
import { describe, expect, it, vi } from 'vitest';
import type { HoleCards } from '../../src/advice/equity';
import {
  classifyCombo,
  estimateOpponentRanges,
  narrowRange,
  potInBetsBefore,
} from '../../src/advice/ranges';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import sixMaxRaw from '../../src/advice/ranges/six-max.json' with { type: 'json' };

const STAKES_4_8 = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
const ALL_CARDS: readonly Card[] = Array.from({ length: 52 }, (_, i) => i);
/** Button 1: SB 2, BB 3, UTG 4, HJ 5, CO 6, BTN 1. Seat 3's hole cards sit at deck 1 and 7. */
const POSITIONS = [1, 7, 13, 14, 15, 17, 19];

type Step = [SeatNumber, Action['type'], number?];

/** Seat 3's cards then the board at their deal positions; the other cards fill in order. */
function spotDeck(cards: string): Card[] {
  const fixed = new Map(parseCards(cards).map((card, i) => [POSITIONS[i], card]));
  const used = new Set(fixed.values());
  const filler = ALL_CARDS.filter((card) => !used.has(card));
  return Array.from({ length: 52 }, (_, i) => fixed.get(i) ?? (filler.shift() as Card));
}

function viewAfter(deck: readonly Card[], steps: Step[], seat: SeatNumber): PlayerView {
  let state = createHand({
    stakes: STAKES_4_8,
    seats: [1, 2, 3, 4, 5, 6].map((s) => ({ seat: s as SeatNumber, stack: 160 })),
    button: 1,
    deck,
  });
  for (const [s, type, amount] of steps) {
    const action = (amount === undefined ? { seat: s, type } : { seat: s, type, amount }) as Action;
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    state = result.state;
  }
  return playerView(state, seat);
}

const combo = (text: string): HoleCards => parseCards(text) as unknown as HoleCards;
const FIXTURE = ['Kh Kd', '8h 7h', 'Ah Kh', '9h 9d', '6h 5h', 'Th 9h', 'Qh Jh', 'Ac 2c'].map(combo);
const FLOP = parseCards('Ks 8d 7c');

/** UTG (4) limps, HJ/CO/BTN fold, SB (2) completes, BB (3) checks. */
const LIMPED: Step[] = [
  [4, 'call', 4],
  [5, 'fold'],
  [6, 'fold'],
  [1, 'fold'],
  [2, 'call', 2],
  [3, 'check'],
];

describe('TASK-17.1 bluff share rules', () => {
  it('rejects an invalid pot in bets and a missing bet', () => {
    for (const [p, text] of [
      [-1, '-1'],
      [Number.NaN, 'NaN'],
      [Number.POSITIVE_INFINITY, 'Infinity'],
    ] as const) {
      expect(() => narrowRange(FIXTURE, FLOP, 'bet', p)).toThrow(
        new RangeError(`Invalid pot in bets "${text}"`),
      );
      expect(() => narrowRange(FIXTURE, FLOP, 'call', p)).toThrow(RangeError);
    }
    // P = 0 is valid: a = k, so every Air combo (2 < 6) stays.
    expect(narrowRange(FIXTURE, FLOP, 'bet', 0)).toEqual(FIXTURE);

    const flopBet = viewAfter(spotDeck('Ad Qd Ks 8d 7c 2h 3s'), [...LIMPED, [2, 'bet', 4]], 3);
    expect(() => potInBetsBefore(flopBet, 2, 'turn')).toThrow(
      new RangeError('Seat 2 made no bet on the turn'),
    );
    expect(() => potInBetsBefore(flopBet, 3, 'flop')).toThrow(
      new RangeError('Seat 3 made no bet on the flop'),
    );
  });

  // TASK-17.2: was "river bets keep today’s rule …" before river bet ranges kept the bluff share.
  it('river bets keep the Air-and-Draw share and an all-Air range is kept by the nothing-left rule', async () => {
    // Everyone checks the flop and turn; the SB bets the river.
    const river = viewAfter(
      spotDeck('Ad Qd Ks 8d 7c 2h 3s'),
      [
        ...LIMPED,
        [2, 'check'],
        [3, 'check'],
        [4, 'check'],
        [2, 'check'],
        [3, 'check'],
        [4, 'check'],
        [2, 'bet', 8],
      ],
      3,
    );
    expect(river.street).toBe('river');
    const sb = estimateOpponentRanges(river).find((o) => o.seat === 2);
    expect(sb).toBeDefined();
    let prev = sb?.start ?? [];
    for (const size of [3, 4]) {
      const checked = narrowRange(prev, river.board.slice(0, size), 'check');
      if (checked.length > 0) prev = checked;
    }
    expect(sb?.combos).toEqual(
      narrowRange(prev, river.board, 'bet', potInBetsBefore(river, 2, 'river')),
    );
    const isValue = (c: HoleCards) => ['strong', 'pair'].includes(classifyCombo(c, river.board));
    expect(sb?.combos.some((c) => !isValue(c))).toBe(true);
    expect(sb?.combos.filter(isValue).length).toBe(prev.filter(isValue).length);
    // A river range of only missed draws and Air has k = 0, so a river bet keeps nothing.
    const busted = prev.filter((c) => !isValue(c));
    expect(busted.length).toBeGreaterThan(0);
    expect(narrowRange(busted, river.board, 'bet', 1)).toEqual([]);

    // The SB completes only 4-3 offsuit: all Air on 2c 7d 9h, so a flop bet leaves k = 0, a = 0 and nothing.
    const data = JSON.parse(JSON.stringify(sixMaxRaw)) as {
      ranges: { position: string; line: string; hands: string }[];
    };
    for (const range of data.ranges) {
      if (range.position === 'SB' && range.line === 'limp') range.hands = '43o';
    }
    vi.resetModules();
    vi.doMock('../../src/advice/ranges/six-max.json', () => ({ default: data }));
    const ranges = await import('../../src/advice/ranges');
    const flop = parseCards('2c 7d 9h');
    const allAir = viewAfter(spotDeck('Ad Qd 2c 7d 9h'), [...LIMPED, [2, 'bet', 4]], 3);
    const limper = ranges.estimateOpponentRanges(allAir).find((o) => o.seat === 2);
    expect(limper).toMatchObject({ position: 'SB', line: 'limp' });
    expect(limper?.start.length).toBe(12);
    expect(limper?.start.every((c) => ranges.classifyCombo(c, flop) === 'air')).toBe(true);
    expect(ranges.narrowRange(limper?.start ?? [], flop, 'bet', 3)).toEqual([]);
    expect(limper?.combos).toEqual(limper?.start);
    vi.doUnmock('../../src/advice/ranges/six-max.json');
    vi.resetModules();
  });

  it('pot in bets sums every chip added before the bet', () => {
    const deck = spotDeck('Ad Qd Ks 8d 7c 2h 3s');
    // Blinds 2 + 4, UTG limp 4, SB completes 2: 12 before the SB's flop bet, 3 small bets.
    expect(potInBetsBefore(viewAfter(deck, [...LIMPED, [2, 'bet', 4]], 3), 2, 'flop')).toBe(3);

    // Flop: SB bets, BB raises, UTG folds, SB calls. Turn: SB checks, the flop raiser (BB) bets.
    const turn = viewAfter(
      deck,
      [
        ...LIMPED,
        [2, 'bet', 4],
        [3, 'raise', 8],
        [4, 'fold'],
        [2, 'call', 4],
        [2, 'check'],
        [3, 'bet', 8],
      ],
      2,
    );
    const betAt = turn.actions.findIndex(
      (a) => a.street === 'turn' && a.seat === 3 && a.type === 'bet',
    );
    const before = turn.actions.slice(0, betAt).reduce((sum, a) => sum + a.added, 0);
    expect(before).toBe(28);
    expect(potInBetsBefore(turn, 3, 'turn')).toBe(before / 8);
    expect(potInBetsBefore(turn, 2, 'flop')).toBe(3);
  });
});
