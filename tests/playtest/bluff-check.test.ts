import { describe, expect, it } from 'vitest';
import type { LineUpSeat } from '../../src/bots/lineup';
import type { StyleName } from '../../src/bots/style';
import type { ActionRecord, HandResult, SeatNumber } from '../../src/engine/hand';
import type { ActionStep } from '../../src/engine/invariants';
import type { BetReason, BetRecord } from '../../src/playtest/bet-record';
import {
  BluffCheck,
  bluffFigures,
  bluffLimitLines,
  EMPTY_BLUFF_TALLY,
  formatBluffReport,
  judgeBluffBands,
  judgeForbiddenBluffs,
  judgePureBluffProfit,
  NO_BLUFFS,
  type BluffTally,
  type JudgedBluffBands,
} from '../../src/playtest/bluff-check';
import { handReplayCode, playHand, type PlayedHand } from '../../src/playtest/runner';
import { formatStyleReport, STYLE_BANDS } from '../../src/playtest/style-check';
import { EMPTY_STYLE_COUNTS, type StyleCounts } from '../../src/stats/style-stats';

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

const TAG_BANDS: JudgedBluffBands = new Map([
  ['TAG', { riverBluffShare: [8, 20], headsUpCbetRate: [60, 80] }],
]);

describe('judgeBluffBands', () => {
  it('judgeBluffBands treats missing figures as outside and skips unjudged styles and undefined bands', () => {
    const empty = new Map<StyleName, BluffTally>([['TAG', EMPTY_BLUFF_TALLY]]);
    expect(judgeBluffBands(empty, TAG_BANDS)).toEqual([
      'Outside band: TAG river bluff share n/a (band 8.0-20.0%)',
      'Outside band: TAG heads-up c-bet rate n/a (band 60.0-80.0%)',
    ]);
    const judgedText = formatBluffReport(empty, TAG_BANDS);
    expect(judgedText).toContain(
      'river bluff share n/a (band 8.0-20.0%), heads-up c-bet rate n/a (band 60.0-80.0%), pure bluffs',
    );
    expect(judgedText.trimEnd().endsWith('(reported, no pass bar)')).toBe(true);

    const plain = formatBluffReport(empty);
    expect(judgeBluffBands(empty, new Map())).toEqual([]);
    expect(formatBluffReport(empty, new Map())).toBe(plain);
    expect(plain).toContain('river bluff share n/a, heads-up c-bet rate n/a, pure bluffs');

    const rockOnly: JudgedBluffBands = new Map([
      ['Rock', { riverBluffShare: [8, 20], headsUpCbetRate: [60, 80] }],
    ]);
    expect(judgeBluffBands(empty, rockOnly)).toEqual([]);
    expect(formatBluffReport(empty, rockOnly)).toBe(plain);

    const riverOnly: JudgedBluffBands = new Map([['TAG', { riverBluffShare: [8, 20] }]]);
    expect(judgeBluffBands(empty, riverOnly)).toEqual([
      'Outside band: TAG river bluff share n/a (band 8.0-20.0%)',
    ]);
    expect(formatBluffReport(empty, riverOnly)).toContain(
      'river bluff share n/a (band 8.0-20.0%), heads-up c-bet rate n/a, pure bluffs',
    );
    expect(judgeBluffBands(empty, new Map([['TAG', {}]]))).toEqual([]);
    expect(formatBluffReport(empty, new Map([['TAG', {}]]))).toBe(plain);
  });

  it('judges one-decimal figures with inclusive edges, styles in order, river before heads-up', () => {
    const tally = (riverBluffs: number, headsUpBets: number): BluffTally => ({
      ...EMPTY_BLUFF_TALLY,
      riverBluffs,
      riverBets: 1000,
      headsUpBets,
      headsUpFlops: 1000,
    });
    const judge = (t: BluffTally) => judgeBluffBands(new Map([['TAG', t]]), TAG_BANDS);
    expect(judge(tally(79, 599))).toEqual([
      'Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)',
      'Outside band: TAG heads-up c-bet rate 59.9% (band 60.0-80.0%)',
    ]);
    expect(judge(tally(201, 801))).toEqual([
      'Outside band: TAG river bluff share 20.1% (band 8.0-20.0%)',
      'Outside band: TAG heads-up c-bet rate 80.1% (band 60.0-80.0%)',
    ]);
    expect(judge(tally(80, 800))).toEqual([]);
    expect(judge(tally(200, 600))).toEqual([]);
    // 7.96% rounds to 8.0 and is inside (A-3).
    expect(judge({ ...tally(199, 700), riverBets: 2500 })).toEqual([]);
    expect(formatBluffReport(new Map([['TAG', tally(79, 700)]]), TAG_BANDS)).toContain(
      'river bluff share 7.9% (79/1000) (band 8.0-20.0%), heads-up c-bet rate 70.0% (700/1000) (band 60.0-80.0%), pure bluffs',
    );

    const both: JudgedBluffBands = new Map([
      ['Rock', { riverBluffShare: [50, 60] }],
      ['TAG', { headsUpCbetRate: [90, 100] }],
    ]);
    expect(
      judgeBluffBands(
        new Map<StyleName, BluffTally>([
          ['Rock', tally(100, 700)],
          ['TAG', tally(100, 700)],
        ]),
        both,
      ),
    ).toEqual([
      'Outside band: TAG heads-up c-bet rate 70.0% (band 90.0-100.0%)',
      'Outside band: Rock river bluff share 10.0% (band 50.0-60.0%)',
    ]);
    expect(judgeBluffBands(new Map(), TAG_BANDS)).toEqual([]);
  });
});

describe('formatStyleReport extra Outside band lines', () => {
  const inside: StyleCounts = {
    ...EMPTY_STYLE_COUNTS,
    handsDealt: 1000,
    voluntary: 220,
    preflopRaised: 180,
    postflopAggressive: 55,
    postflopCalls: 45,
  };
  const extra = 'Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)';

  it('formatStyleReport lists extra Outside band lines and fails the check', () => {
    const counts = new Map<StyleName, StyleCounts>([['TAG', inside]]);
    const failed = formatStyleReport(counts, new Map(), true, STYLE_BANDS, [extra]);
    expect(failed.passed).toBe(false);
    const lines = failed.text.split('\n');
    expect(lines.indexOf(extra)).toBeGreaterThan(0);
    expect(lines.indexOf('Style check: failed')).toBe(lines.indexOf(extra) + 1);

    const passed = formatStyleReport(counts, new Map(), true, STYLE_BANDS, []);
    expect(passed.passed).toBe(true);
    expect(passed.text).toContain('Style check: passed\n');

    const unchecked = formatStyleReport(counts, new Map(), false, STYLE_BANDS, [extra]);
    expect(unchecked.passed).toBe(true);
    expect(unchecked.text).not.toContain(extra);
    expect(unchecked.text).not.toContain('Style check');

    const tooLoose = formatStyleReport(
      new Map<StyleName, StyleCounts>([['TAG', { ...inside, voluntary: 500 }]]),
      new Map(),
      true,
      STYLE_BANDS,
      [extra],
    );
    const loose = tooLoose.text.split('\n');
    const styleOutside = loose.findIndex((line) => line.startsWith('Outside band: TAG VPIP'));
    expect(styleOutside).toBeGreaterThan(0);
    expect(loose.indexOf(extra)).toBe(styleOutside + 1);
    expect(loose.indexOf('Style check: failed')).toBe(styleOutside + 2);
  });

  it('semi-bluff raises are counted apart and limit lines print after the style lines', () => {
    expect(EMPTY_BLUFF_TALLY.semiBluffRaises).toBe(0);
    const check = new BluffCheck();
    const raise = record(2, 'semi-bluff');
    check.onBet({ ...raise, action: { seat: 2, type: 'raise', amount: 8 } });
    check.onBet(record(3, 'semi-bluff'));
    check.add(played(1));
    expect(tallyOf(check)).toMatchObject({ semiBluffs: 2, semiBluffRaises: 1 });

    const rock = new Map<StyleName, BluffTally>([
      ['Rock', { ...EMPTY_BLUFF_TALLY, semiBluffRaises: 1 }],
      ['TAG', { ...EMPTY_BLUFF_TALLY, semiBluffRaises: 4 }],
    ]);
    expect(bluffLimitLines(rock)).toEqual([
      'Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0, semi-bluff raises 1 (each must be 0)',
    ]);
    expect(bluffLimitLines(new Map([['TAG', EMPTY_BLUFF_TALLY]]))).toEqual([]);

    const counts = new Map<StyleName, StyleCounts>([
      ['TAG', inside],
      ['Rock', inside],
    ]);
    const lines = formatStyleReport(counts, new Map(), true, STYLE_BANDS, [], ['X']).text.split(
      '\n',
    );
    const lastStyle = lines.findLastIndex((line) => line.startsWith('Style: '));
    expect(lines[lastStyle]).toMatch(/^Style: Rock, /);
    expect(lines[lastStyle + 1]).toBe('X');
    const unchecked = formatStyleReport(counts, new Map(), false, STYLE_BANDS, [], ['X']);
    expect(unchecked.text.split('\n')).not.toContain('X');
  });

  it('a style that never bluffs is judged on every bluff count without a limits line', () => {
    expect(
      judgeForbiddenBluffs(
        new Map([['TAG', { ...EMPTY_BLUFF_TALLY, semiBluffs: 3 }]]),
        new Map([['TAG', ['semiBluffs']]]),
      ),
    ).toEqual(['Outside band: TAG semi-bluffs 3 (must be 0)']);
    const station = new Map<StyleName, BluffTally>([
      [
        'Calling station',
        { ...EMPTY_BLUFF_TALLY, continuationBetBluffs: 5, semiBluffs: 5, riverBluffs: 5 },
      ],
    ]);
    expect(judgeForbiddenBluffs(station, NO_BLUFFS)).toEqual([
      'Outside band: Calling station continuation-bet bluffs 5 (must be 0)',
      'Outside band: Calling station semi-bluffs 5 (must be 0)',
      'Outside band: Calling station river bluffs 5 (must be 0)',
    ]);
    expect(bluffLimitLines(station)).toEqual([]);
  });
});

describe('REQ-112.1 pure-bluff pass bar', () => {
  const PASS_BAR = '(REQ-112.1 pass bar: won without showdown must be at least the mean)';
  const tagTally = (pureBluffsWon: number, pureBluffs = 1000): Map<StyleName, BluffTally> =>
    new Map([
      [
        'TAG',
        {
          ...EMPTY_BLUFF_TALLY,
          pureBluffs,
          pureBluffsWon,
          breakEvenTotal: 200 * (pureBluffs / 1000),
        },
      ],
    ]);
  const flagged: JudgedBluffBands = new Map([['TAG', { pureBluffProfit: true }]]);

  it('judgePureBluffProfit fails 19.9% against a 20.0% mean, passes at equal and fails n/a', () => {
    const miss =
      'Outside band: TAG pure bluffs won without showdown 19.9% (199/1000), must be at least the mean break-even fold rate 20.0% (REQ-112.1)';
    expect(judgePureBluffProfit(tagTally(199), flagged)).toEqual([miss]);
    expect(judgePureBluffProfit(tagTally(200), flagged)).toEqual([]);
    expect(judgePureBluffProfit(tagTally(400), flagged)).toEqual([]);
    expect(judgePureBluffProfit(tagTally(0, 0), flagged)).toEqual([
      'Outside band: TAG pure bluffs won without showdown n/a, must be at least the mean break-even fold rate n/a (REQ-112.1)',
    ]);
    expect(judgePureBluffProfit(new Map(), flagged)).toEqual([]);

    const counts = new Map<StyleName, StyleCounts>([
      [
        'TAG',
        {
          ...EMPTY_STYLE_COUNTS,
          handsDealt: 1000,
          voluntary: 220,
          preflopRaised: 180,
          postflopAggressive: 55,
          postflopCalls: 45,
        },
      ],
    ]);
    const report = formatStyleReport(counts, new Map(), true, STYLE_BANDS, [miss]);
    expect(report.passed).toBe(false);
    const lines = report.text.split('\n');
    expect(lines.indexOf('Style check: failed')).toBe(lines.indexOf(miss) + 1);
  });

  it('formatBluffReport marks only flagged styles with the REQ-112.1 pass bar', () => {
    const tallies = tagTally(199);
    const line = (judged: JudgedBluffBands): string =>
      formatBluffReport(tallies, judged).split('\n')[1] ?? '';
    expect(line(flagged)).toBe(
      'Bluffs: TAG, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share n/a, heads-up c-bet rate n/a, ' +
        `pure bluffs won without showdown 19.9% (199/1000), mean break-even fold rate 20.0% ${PASS_BAR}`,
    );
    const unflagged: JudgedBluffBands = new Map([['TAG', { riverBluffShare: [8, 20] }]]);
    const rockFlagged: JudgedBluffBands = new Map([['Rock', { pureBluffProfit: true }]]);
    for (const judged of [unflagged, rockFlagged, new Map()] as JudgedBluffBands[]) {
      expect(line(judged)).toMatch(/mean break-even fold rate 20\.0% \(reported, no pass bar\)$/);
      expect(judgePureBluffProfit(tallies, judged)).toEqual([]);
    }
  });
});
