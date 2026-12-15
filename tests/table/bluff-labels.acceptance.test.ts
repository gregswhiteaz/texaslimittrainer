import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseCard, type Card } from '../../src/engine/cards';
import type { ActionRecord, SeatNumber } from '../../src/engine/hand';
import { bluffLabels } from '../../src/table/review';
import { completedHand, type CompletedHand, type TableState } from '../../src/table/session';
import {
  REVIEW_BEN_BLUFF_FOLDED_TO,
  REVIEW_BEN_BLUFFS,
  REVIEW_DEE_MUCKS,
  REVIEW_USER_BLUFFS,
} from '../support/table-scenarios';

vi.setConfig({ testTimeout: 30_000 });

function done(table: TableState): CompletedHand {
  const hand = completedHand(table);
  if (hand === null) throw new Error('Hand not complete');
  return hand;
}

const hole = (codes: string): [Card, Card] => {
  const [a, b] = codes.split(' ').map(parseCard);
  if (a === undefined || b === undefined) throw new Error(`Two cards expected: ${codes}`);
  return [a, b];
};

/** `hand` with `seat`'s shown cards replaced by `codes`. */
function withShown(hand: CompletedHand, seat: SeatNumber, codes: string): CompletedHand {
  const shown = hand.shown;
  if (shown === null) throw new Error('No showdown');
  return {
    ...hand,
    shown: {
      shown: shown.shown.map((s) => (s.seat === seat ? { ...s, holeCards: hole(codes) } : s)),
    },
  };
}

/** `hand` with its river actions replaced by `river`. */
function withRiver(hand: CompletedHand, river: readonly ActionRecord[]): CompletedHand {
  return { ...hand, actions: [...hand.actions.filter((a) => a.street !== 'river'), ...river] };
}

const BEN_FLUSH_DRAW = { seat: 2, text: 'Ben bluffed the river with a missed flush draw.' };

describe('bluffLabels', () => {
  it("Ben's missed flush draw river bet is labelled", () => {
    const hand = done(REVIEW_BEN_BLUFFS);
    expect(hand.board).toEqual('Kh 7h 2c 4d Js'.split(' ').map(parseCard));
    expect(hand.shown?.shown.find((s) => s.seat === 2)?.holeCards).toEqual(hole('Qh 9h'));
    expect(hand.actions.some((a) => a.seat === 2 && a.street === 'river' && a.type === 'bet')).toBe(
      true,
    );
    expect(bluffLabels(hand)).toEqual([BEN_FLUSH_DRAW]);
  });

  it('a missed straight draw and a missed flush and straight draw name their draw', () => {
    const hand = done(REVIEW_BEN_BLUFFS);
    expect(bluffLabels(withShown(hand, 2, '6c 5d'))).toEqual([
      { seat: 2, text: 'Ben bluffed the river with a missed straight draw.' },
    ]);
    expect(bluffLabels(withShown(hand, 2, '6h 5h'))).toEqual([
      { seat: 2, text: 'Ben bluffed the river with a missed flush and straight draw.' },
    ]);
  });

  it('a pair or strong river bet gets no label', () => {
    const hand = done(REVIEW_DEE_MUCKS);
    expect(hand.shown?.shown.find((s) => s.seat === 2)?.holeCards).toEqual(hole('Kd 7c'));
    expect(hand.actions.some((a) => a.seat === 2 && a.street === 'river' && a.type === 'bet')).toBe(
      true,
    );
    expect(bluffLabels(hand)).toEqual([]);
    expect(bluffLabels(withShown(hand, 2, 'Kd 9c'))).toEqual([]);
  });

  it('a missed draw that only checked or called the river gets no label', () => {
    const hand = done(REVIEW_BEN_BLUFFS);
    const benBet = hand.actions.find(
      (a) => a.seat === 2 && a.street === 'river' && a.type === 'bet',
    );
    if (benBet === undefined) throw new Error('Ben did not bet the river');
    expect(hand.shown?.shown.find((s) => s.seat === 2)?.holeCards).toEqual(hole('Qh 9h'));
    expect(hand.shown?.shown.map((s) => s.seat)).toEqual([2, 5]);

    const checked = withRiver(hand, [
      { street: 'river', seat: 2, type: 'check', amount: 0, added: 0 },
      { street: 'river', seat: 5, type: 'check', amount: 0, added: 0 },
    ]);
    expect(bluffLabels(checked)).toEqual([]);

    const called = withRiver(hand, [
      { street: 'river', seat: 2, type: 'check', amount: 0, added: 0 },
      { street: 'river', seat: 5, type: 'bet', amount: benBet.amount, added: benBet.added },
      { street: 'river', seat: 2, type: 'call', amount: benBet.amount, added: benBet.added },
    ]);
    expect(bluffLabels(called)).toEqual([]);

    expect(bluffLabels(withRiver(hand, [benBet]))).toEqual([BEN_FLUSH_DRAW]);
  });

  it('no label after a fold-out or for a mucked or folded bettor', () => {
    const foldedTo = done(REVIEW_BEN_BLUFF_FOLDED_TO);
    expect(foldedTo.shown).toBeNull();
    expect(
      foldedTo.actions.some((a) => a.seat === 2 && a.street === 'river' && a.type === 'bet'),
    ).toBe(true);
    expect(bluffLabels(foldedTo)).toEqual([]);

    const hand = done(REVIEW_BEN_BLUFFS);
    const userOnly: CompletedHand = {
      ...hand,
      shown: { shown: (hand.shown?.shown ?? []).filter((s) => s.seat === hand.userSeat) },
    };
    expect(userOnly.shown?.shown.map((s) => s.seat)).toEqual([5]);
    expect(bluffLabels(userOnly)).toEqual([]);
  });

  it("the user's own river bluff is never labelled", () => {
    const hand = done(REVIEW_USER_BLUFFS);
    expect(hand.userSeat).toBe(5);
    expect(hand.shown?.shown.find((s) => s.seat === 5)?.holeCards).toEqual(hole('Qh 9h'));
    expect(hand.actions.some((a) => a.seat === 5 && a.street === 'river' && a.type === 'bet')).toBe(
      true,
    );
    expect(bluffLabels(hand)).toEqual([]);
  });

  it('labels read only shown cards, board and public actions', () => {
    const hand = done(REVIEW_BEN_BLUFFS);
    const ben = hand.seats.find((s) => s.seat === 2);
    if (ben === undefined) throw new Error('Ben not seated');
    const restyled: CompletedHand = {
      ...hand,
      seats: hand.seats.map((s) =>
        s.seat === 2
          ? { ...s, style: s.style === 'Maniac' ? 'Rock' : 'Maniac', botId: (s.botId ?? 0) + 99 }
          : s,
      ),
    };
    expect(restyled.seats.find((s) => s.seat === 2)?.style).not.toBe(ben.style);
    expect(bluffLabels(restyled)).toEqual(bluffLabels(hand));
    expect(bluffLabels(restyled)).toEqual([BEN_FLUSH_DRAW]);

    const source = readFileSync('src/table/review.ts', 'utf8');
    for (const banned of [
      "'../bots",
      "'../playtest",
      'BetRecord',
      'BET_REASONS',
      'bluffTrace',
      '.style',
      'botId',
    ]) {
      expect(source).not.toContain(banned);
    }
  });
});
