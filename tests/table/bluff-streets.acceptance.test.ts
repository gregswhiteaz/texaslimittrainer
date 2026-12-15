import { describe, expect, it, vi } from 'vitest';
import type { HoleCards } from '../../src/advice/equity';
import { classifyCombo } from '../../src/advice/ranges';
import { parseCard, type Card } from '../../src/engine/cards';
import type { ActionRecord } from '../../src/engine/hand';
import { bluffLabels } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import { REVIEW_BEN_AIR_FLOP } from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

const cards = (codes: string): Card[] => codes.split(' ').map(parseCard);
const hole = (codes: string): [Card, Card] => {
  const [a, b] = cards(codes);
  if (a === undefined || b === undefined) throw new Error(`Two cards expected: ${codes}`);
  return [a, b];
};

/** `street:seat:type` tokens, each with amount/added 4. */
const actions = (tokens: string): ActionRecord[] =>
  tokens.split(' ').map((token) => {
    const [street, seat, type] = token.split(':');
    return {
      street: street as ActionRecord['street'],
      seat: Number(seat),
      type: type as ActionRecord['type'],
      amount: 4,
      added: 4,
    };
  });

/** Ben (seat 2) shows `ben`; the user (seat 5) shows Tc Td. */
const labels = (board: string, ben: string, moves: string) =>
  bluffLabels({
    userSeat: 5,
    seats: [
      { seat: 2, name: 'Ben' },
      { seat: 5, name: 'You' },
    ],
    board: cards(board),
    actions: actions(moves),
    shown: {
      shown: [
        { seat: 2, holeCards: hole(ben) },
        { seat: 5, holeCards: hole('Tc Td') },
      ],
    },
  });

const ben = (text: string) => [{ seat: 2, text }];
const RIVER_BET = 'river:2:bet river:5:call';
const FLOP_AND_RIVER_BET = 'flop:2:bet flop:5:call river:2:bet river:5:call';

describe('bluff labels on every street', () => {
  it('a river air bet names the higher hole card', () => {
    expect(labels('Js 9d 5c 3h 2s', 'Kc 8d', RIVER_BET)).toEqual(
      ben('Ben bluffed the river with king high.'),
    );
  });

  it("air labels use the higher hole card's rank word, not the board's", () => {
    expect(labels('Ac Qh 9c 4d 2s', 'Js 7d', RIVER_BET)).toEqual(
      ben('Ben bluffed the river with jack high.'),
    );
    const boardA = '9s Jh Kd 7c 5h';
    const boardB = '8s Th Qd 6c 4h';
    const cases: [string, string, string][] = [
      ['3', boardA, 'three'],
      ['4', boardA, 'four'],
      ['5', boardB, 'five'],
      ['6', boardA, 'six'],
      ['7', boardB, 'seven'],
      ['8', boardA, 'eight'],
      ['9', boardB, 'nine'],
      ['T', boardA, 'ten'],
      ['J', boardB, 'jack'],
      ['Q', boardA, 'queen'],
      ['K', boardB, 'king'],
      ['A', boardA, 'ace'],
    ];
    for (const [rank, board, word] of cases) {
      const held = `${rank}s 2d`;
      expect(classifyCombo(hole(held) as HoleCards, cards(board))).toBe('air');
      const [label] = labels(board, held, RIVER_BET);
      expect(label?.text).toBe(`Ben bluffed the river with ${word} high.`);
    }
  });

  it('a flop air bet followed by checks and calls names the flop', () => {
    const hand = done(REVIEW_BEN_AIR_FLOP);
    expect(hand.board).toEqual(cards('Kh 7h 2c 4d Js'));
    expect(hand.shown?.shown.find((s) => s.seat === 2)?.holeCards).toEqual(hole('Qc 8d'));
    expect(hand.actions.some((a) => a.seat === 2 && a.street === 'flop' && a.type === 'bet')).toBe(
      true,
    );
    const later = hand.actions.filter(
      (a) => a.seat === 2 && (a.street === 'turn' || a.street === 'river'),
    );
    expect(later.length).toBeGreaterThan(0);
    expect(later.some((a) => a.type === 'bet' || a.type === 'raise')).toBe(false);
    expect(bluffLabels(hand)).toEqual(ben('Ben bluffed the flop with queen high.'));
  });

  it('a turn raise with a four-flush is a flush draw semi-bluff', () => {
    expect(
      labels(
        'Kh 7h 2c 4h Js',
        'Qh 9c',
        'turn:2:check turn:5:bet turn:2:raise turn:5:call river:2:check river:5:check',
      ),
    ).toEqual(ben('Ben semi-bluffed the turn with a flush draw.'));
  });

  it('flop semi-bluffs name a straight draw or a flush and straight draw', () => {
    const board = '7h 4h Kc Js Qd';
    const moves = 'flop:2:bet flop:5:call turn:2:check turn:5:check river:2:check river:5:check';
    expect(labels(board, '6c 5d', moves)).toEqual(
      ben('Ben semi-bluffed the flop with a straight draw.'),
    );
    expect(labels(board, '6h 5h', moves)).toEqual(
      ben('Ben semi-bluffed the flop with a flush and straight draw.'),
    );
  });

  it('a bot that bluffed the flop and the river gets one line naming the river', () => {
    const board = 'Kh 7h 2c 4d Js';
    const moves = 'flop:2:bet flop:5:call turn:2:check turn:5:check river:2:bet river:5:call';
    expect(labels(board, 'Qh 9h', moves)).toEqual(
      ben('Ben bluffed the river with a missed flush draw.'),
    );
    expect(labels(board, 'Qc 8d', moves)).toEqual(ben('Ben bluffed the river with queen high.'));
  });

  it('a flop air bet then value bets after pairing names the flop', () => {
    expect(
      labels(
        'Kh 7h 2c 8s 4d',
        'Qc 8d',
        'flop:2:bet flop:5:call turn:2:bet turn:5:call river:2:bet river:5:call',
      ),
    ).toEqual(ben('Ben bluffed the flop with queen high.'));
  });

  it('strong or pair bets and preflop raises get no label', () => {
    const board = 'Kh 7h 2c 4d Js';
    const aggressive =
      'preflop:2:raise preflop:5:call flop:2:bet flop:5:call turn:2:bet turn:5:raise ' +
      'turn:2:raise turn:5:call river:2:bet river:5:call';
    expect(labels(board, 'Kd 7c', aggressive)).toEqual([]);
    expect(labels(board, 'Kd 9c', aggressive)).toEqual([]);
    expect(
      labels(
        board,
        'Qc 8d',
        'preflop:2:raise preflop:5:call flop:2:check flop:5:check turn:2:check turn:5:check ' +
          'river:2:check river:5:check',
      ),
    ).toEqual([]);
  });

  it('a board-made straight or flush is not a bluff street', () => {
    const straight = '5c 6d 7h 8s 9c';
    expect(labels(straight, 'Ad 2h', RIVER_BET)).toEqual([]);
    expect(labels(straight, 'Ad 2h', FLOP_AND_RIVER_BET)).toEqual(
      ben('Ben bluffed the flop with ace high.'),
    );
    expect(labels('2h 5h 8h Jh Kh', 'Ah 3c', FLOP_AND_RIVER_BET)).toEqual(
      ben('Ben semi-bluffed the flop with a flush draw.'),
    );
  });
});
