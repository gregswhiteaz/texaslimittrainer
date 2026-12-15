import { describe, expect, it } from 'vitest';
import type { LineUpSeat } from '../../src/bots/lineup';
import type { StyleName } from '../../src/bots/style';
import type { ActionRecord, HandResult, SeatNumber } from '../../src/engine/hand';
import type { ActionStep } from '../../src/engine/invariants';
import type { BetReason, BetRecord } from '../../src/playtest/bet-record';
import {
  BluffCheck,
  bluffFigures,
  EMPTY_BLUFF_TALLY,
  formatBluffReport,
  type BluffTally,
} from '../../src/playtest/bluff-check';
import { handReplayCode, playHand, type PlayedHand } from '../../src/playtest/runner';

/** Hand `k` of seed 42 at 6 seats, all TAG, played clean. */
const played = (k: number): PlayedHand => playHand(handReplayCode(42, k), 6, 1, k);

/** Seat 1 the user; seats 2.. the given styles. */
const lineUp = (...styles: StyleName[]): LineUpSeat[] => [
  { seat: 1, kind: 'user', style: null, name: null },
  ...styles.map((style, i): LineUpSeat => ({
    seat: i + 2,
    kind: 'bot',
    style,
    name: `Bot ${i + 2}`,
  })),
];

const record = (
  seat: SeatNumber,
  reason: BetReason,
  street: BetRecord['street'] = 'flop',
  style: StyleName = 'TAG',
  breakEvenFoldRate: number | null = reason === 'value' ? null : 0.2,
): BetRecord => ({
  hand: 1,
  actionNumber: 1,
  seat,
  style,
  street,
  action: { seat, type: 'bet', amount: 4 },
  reason,
  handClass: null,
  liveOpponents: 1,
  betsOnStreet: 0,
  checkedThisStreet: false,
  valueDecision: 'bet',
  foldChance: null,
  breakEvenFoldRate,
});

type Act = readonly [street: ActionRecord['street'], seat: SeatNumber, type: ActionRecord['type']];

/** A clean finished hand with `seats` dealt in and the given actions (blinds included as written). */
function hand(
  seats: readonly SeatNumber[],
  acts: readonly Act[],
  result: Pick<HandResult, 'endedBy'> & { winner: SeatNumber },
  lineUpSeats?: readonly LineUpSeat[],
): PlayedHand {
  return {
    number: 1,
    record: { seats: seats.map((seat) => ({ seat, stack: 160 })) },
    final: {
      actions: acts.map(([street, seat, type]) => ({ street, seat, type, amount: 0, added: 0 })),
      result: {
        endedBy: result.endedBy,
        showdown: [],
        awards: [{ pot: 0, amount: 10, winners: [{ seat: result.winner, amount: 10 }] }],
      },
    },
    violations: 0,
    violation: null,
    dealViolations: [],
    ...(lineUpSeats === undefined ? {} : { lineUp: lineUpSeats }),
  } as unknown as PlayedHand;
}

const tallyOf = (check: BluffCheck, style: StyleName = 'TAG'): BluffTally =>
  check.tallies().get(style) as BluffTally;

describe('BluffCheck', () => {
  it('violating hands count nothing and their records are dropped', () => {
    const faulty = playHand(handReplayCode(42, 1), 6, 1, 1, {
      onAction: (step: ActionStep) => [
        { invariant: 'test-fault', message: `fault at ${step.action.seat}` },
      ],
    });
    expect(faulty.violations).toBeGreaterThan(0);
    const check = new BluffCheck();
    check.onBet(record(2, 'river bluff', 'river'));
    check.onBet(record(3, 'semi-bluff'));
    check.onBet(record(4, 'continuation-bet bluff'));
    check.add(faulty);
    expect(check.tallies().size).toBe(0);
    expect(formatBluffReport(check.tallies())).toBe('');

    check.onBet(record(2, 'semi-bluff'));
    check.add(played(1));
    expect([...check.tallies().keys()]).toEqual(['TAG']);
    expect(tallyOf(check)).toMatchObject({
      continuationBetBluffs: 0,
      semiBluffs: 1,
      riverBluffs: 0,
      riverBets: 0,
      pureBluffs: 0,
    });

    const abandoned = { ...played(2), final: { ...played(2).final, result: null } };
    const only = new BluffCheck();
    only.onBet(record(2, 'river bluff', 'river'));
    only.add(abandoned);
    only.add(faulty);
    expect(only.tallies().size).toBe(0);
    expect(formatBluffReport(only.tallies())).toBe('');
  });

  it('line-up hands count bot seats under their style and never the user seat', () => {
    const check = new BluffCheck();
    check.onBet(record(2, 'river bluff', 'river', 'TAG'));
    check.onBet(record(3, 'value', 'river', 'Rock'));
    // Seat 1 (the user) made the last preflop raise and bet the flop heads-up.
    check.add(
      hand(
        [1, 2, 3],
        [
          ['preflop', 1, 'raise'],
          ['preflop', 2, 'fold'],
          ['preflop', 3, 'call'],
          ['flop', 3, 'check'],
          ['flop', 1, 'bet'],
          ['flop', 3, 'fold'],
        ],
        { endedBy: 'fold', winner: 1 },
        lineUp('TAG', 'Rock'),
      ),
    );
    expect([...check.tallies().keys()]).toEqual(['TAG', 'Rock']);
    expect(tallyOf(check, 'TAG')).toMatchObject({ riverBluffs: 1, riverBets: 1, headsUpFlops: 0 });
    expect(tallyOf(check, 'Rock')).toMatchObject({ riverBluffs: 0, riverBets: 1, headsUpFlops: 0 });
  });

  it('only heads-up flops of the last preflop raiser are c-bet spots', () => {
    const check = new BluffCheck();
    const won = { endedBy: 'fold', winner: 1 } as const;
    // (a) multiway: two live opponents at the raiser's first flop action.
    check.add(
      hand(
        [1, 2, 3],
        [
          ['preflop', 1, 'raise'],
          ['preflop', 2, 'call'],
          ['preflop', 3, 'call'],
          ['flop', 2, 'check'],
          ['flop', 3, 'check'],
          ['flop', 1, 'bet'],
          ['flop', 2, 'fold'],
          ['flop', 3, 'fold'],
        ],
        won,
      ),
    );
    // (b) the hand ends preflop.
    check.add(
      hand(
        [1, 2, 3],
        [
          ['preflop', 1, 'raise'],
          ['preflop', 2, 'fold'],
          ['preflop', 3, 'fold'],
        ],
        won,
      ),
    );
    // (c) a limped pot: no preflop raise.
    check.add(
      hand(
        [1, 2],
        [
          ['preflop', 1, 'call'],
          ['preflop', 2, 'check'],
          ['flop', 2, 'check'],
          ['flop', 1, 'bet'],
          ['flop', 2, 'fold'],
        ],
        won,
      ),
    );
    expect(tallyOf(check).headsUpFlops).toBe(0);
    // (d) the opponent bets and folds on the flop after the raiser's first flop action: still a spot.
    check.add(
      hand(
        [1, 2, 3],
        [
          ['preflop', 2, 'raise'],
          ['preflop', 3, 'fold'],
          ['preflop', 1, 'raise'],
          ['preflop', 2, 'call'],
          ['flop', 2, 'check'],
          ['flop', 1, 'check'],
          ['flop', 2, 'bet'],
          ['flop', 1, 'raise'],
          ['flop', 2, 'fold'],
        ],
        won,
      ),
    );
    check.add(
      hand(
        [1, 2],
        [
          ['preflop', 1, 'raise'],
          ['preflop', 2, 'call'],
          ['flop', 2, 'check'],
          ['flop', 1, 'bet'],
          ['flop', 2, 'fold'],
        ],
        won,
      ),
    );
    expect(tallyOf(check)).toMatchObject({ headsUpFlops: 2, headsUpBets: 1 });
    // The opponent bet first: excluded from both counts.
    check.add(
      hand(
        [1, 2],
        [
          ['preflop', 1, 'raise'],
          ['preflop', 2, 'call'],
          ['flop', 2, 'bet'],
          ['flop', 1, 'raise'],
          ['flop', 2, 'fold'],
        ],
        won,
      ),
    );
    expect(tallyOf(check)).toMatchObject({ headsUpFlops: 2, headsUpBets: 1 });
  });

  it('only fold-outs won by the bluffer count as won without showdown', () => {
    const check = new BluffCheck();
    const acts: Act[] = [
      ['preflop', 1, 'raise'],
      ['preflop', 2, 'call'],
    ];
    check.onBet(record(1, 'continuation-bet bluff', 'flop', 'TAG', 0.2));
    check.add(hand([1, 2], acts, { endedBy: 'fold', winner: 2 }));
    check.onBet(record(1, 'river bluff', 'river', 'TAG', 0.25));
    check.add(hand([1, 2], acts, { endedBy: 'showdown', winner: 1 }));
    check.onBet(record(1, 'river bluff', 'river', 'TAG', 0.15));
    check.onBet(record(1, 'semi-bluff', 'turn', 'TAG', 0.4));
    check.add(hand([1, 2], acts, { endedBy: 'fold', winner: 1 }));
    const t = tallyOf(check);
    expect(t).toMatchObject({
      continuationBetBluffs: 1,
      semiBluffs: 1,
      riverBluffs: 2,
      riverBets: 2,
      pureBluffs: 3,
      pureBluffsWon: 1,
    });
    expect(t.breakEvenTotal).toBeCloseTo(0.6, 10);
  });

  it('figures round to one decimal, read n/a on zero denominators and print in style order', () => {
    expect(bluffFigures(EMPTY_BLUFF_TALLY)).toEqual({
      riverBluffShare: null,
      headsUpCbetRate: null,
      wonWithoutShowdown: null,
      meanBreakEvenFoldRate: null,
    });
    const tag: BluffTally = {
      ...EMPTY_BLUFF_TALLY,
      riverBluffs: 2,
      riverBets: 3,
      headsUpFlops: 8,
      headsUpBets: 1,
      pureBluffs: 5,
      pureBluffsWon: 0,
      breakEvenTotal: 1,
    };
    const rock: BluffTally = { ...EMPTY_BLUFF_TALLY, riverBets: 4 };
    const text = formatBluffReport(
      new Map<StyleName, BluffTally>([
        ['Rock', rock],
        ['TAG', tag],
      ]),
    );
    const lines = text.split('\n');
    expect(text.endsWith('\n')).toBe(true);
    expect(lines[0]).toMatch(/^Bluff stats: river bluff share = /);
    expect(lines[1]).toBe(
      'Bluffs: TAG, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 2, river bluff share 66.7% (2/3), heads-up c-bet rate 12.5% (1/8), pure bluffs won without showdown 0.0% (0/5), mean break-even fold rate 20.0% (reported, no pass bar)',
    );
    expect(lines[2]).toBe(
      'Bluffs: Rock, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share 0.0% (0/4), heads-up c-bet rate n/a, pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no pass bar)',
    );
    expect(text).not.toContain('NaN');
    expect(formatBluffReport(new Map())).toBe('');
  });
});
