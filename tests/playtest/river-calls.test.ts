import { describe, expect, it } from 'vitest';
import type { ObservedOpponent } from '../../src/advice/ranges';
import type { Recommendation } from '../../src/advice/recommend';
import type { LineUpSeat } from '../../src/bots/lineup';
import { parseCard, type Card } from '../../src/engine/cards';
import type { ReplayCode } from '../../src/engine/deck';
import {
  applyAction,
  createHand,
  type Action,
  type HandState,
  type SeatNumber,
  type Stakes,
} from '../../src/engine/hand';
import type { PlayerView } from '../../src/engine/player-view';
import { sitAndGoStakes } from '../../src/engine/sit-and-go';
import { main, parseArgs } from '../../src/playtest/cli';
import {
  formatRiverCallReport,
  RiverCallCheck,
  riverCallResults,
  riverCallSummary,
} from '../../src/playtest/river-calls';
import type { GameType, PlayedHand } from '../../src/playtest/runner';

const STAKES: Stakes = { smallBlind: 5, bigBlind: 10, smallBet: 10, bigBet: 20 };
const CODE = '000000000000002a0000000000000001' as ReplayCode;

interface HandSpec {
  /** Hole cards by seat; seats dealt in = its keys. Seat 1 holds the winning hand unless given otherwise. */
  readonly holes: Readonly<Record<number, readonly [string, string]>>;
  readonly actions: readonly Action[];
  readonly stacks?: Readonly<Record<number, number>>;
  readonly stakes?: Stakes;
  readonly game?: GameType;
  readonly lineUp?: readonly LineUpSeat[];
}

/** A hand played through the engine, button seat 1, board 3s 8h 9c Jd Kc. */
function play(spec: HandSpec): PlayedHand {
  const seatList = Object.keys(spec.holes)
    .map(Number)
    .sort((a, b) => a - b);
  const n = seatList.length;
  const order = [...seatList.slice(1), seatList[0] as number];
  const top: string[] = [];
  order.forEach((seat, p) => {
    const [a, b] = spec.holes[seat] as readonly [string, string];
    top[p] = a;
    top[p + n] = b;
  });
  top.push('4d', '3s', '8h', '9c', '5d', 'Jd', '6d', 'Kc');
  const cards = top.map(parseCard);
  const deck: Card[] = [
    ...cards,
    ...Array.from({ length: 52 }, (_, c) => c).filter((c) => !cards.includes(c)),
  ];
  const stakes = spec.stakes ?? STAKES;
  const seats = seatList.map((seat) => ({ seat, stack: spec.stacks?.[seat] ?? 300 }));
  const game = spec.game ?? 'cash';
  let state: HandState = createHand({
    stakes,
    seats,
    button: 1,
    deck,
    gameType: game === 'cash' ? 'cash' : 'sit-and-go',
    level: game === 'cash' ? null : 3,
  });
  for (const action of spec.actions) {
    const applied = applyAction(state, action);
    if (!applied.ok) throw new Error(applied.error.message);
    state = applied.state;
  }
  return {
    number: 1,
    record: {
      replayCode: CODE,
      stakes,
      seats,
      button: 1,
      actions: spec.actions,
      game,
      size: n,
      ...(game === 'sng' ? { level: 3 } : {}),
    },
    final: state,
    violations: 0,
    violation: null,
    dealViolations: [],
    ...(spec.lineUp === undefined ? {} : { lineUp: spec.lineUp }),
  };
}

const ACES: readonly [string, string] = ['As', 'Ah'];
const KINGS: readonly [string, string] = ['Ks', 'Kh'];
const JUNK: readonly [string, string] = ['2c', '7d'];
const JUNK2: readonly [string, string] = ['2d', '7c'];

/** 3-handed (button 1, SB 2, BB 3): seat 1 calls, seat 2 completes, seat 3 checks; flop and turn checked. */
const LIMPED: Action[] = [
  { seat: 1, type: 'call', amount: 10 },
  { seat: 2, type: 'call', amount: 5 },
  { seat: 3, type: 'check' },
  ...[2, 3, 1, 2, 3, 1].map((seat): Action => ({ seat, type: 'check' })),
];

/** The stack-difference definition of A-2, to cross-check each result. */
function stackDiffs(hand: PlayedHand): number[] {
  const me = hand.final.players.find((p) => p.seat === 1);
  if (me === undefined) return [];
  let stack = me.startingStack;
  const diffs: number[] = [];
  for (const a of hand.final.actions) {
    if (a.seat !== 1) continue;
    if (a.street === 'river' && a.type === 'call') {
      diffs.push((me.stack - stack) / hand.record.stakes.bigBet);
    }
    stack -= a.added;
  }
  return diffs;
}

describe('river-calls', () => {
  it('riverCallResults edge rules', () => {
    // River: seat 2 bets $20, seat 3 calls, seat 1 calls and wins $90. Seat 1's preflop call is not counted.
    const single = play({
      holes: { 1: ACES, 2: JUNK, 3: JUNK2 },
      actions: [
        ...LIMPED,
        { seat: 2, type: 'bet', amount: 20 },
        { seat: 3, type: 'call', amount: 20 },
        { seat: 1, type: 'call', amount: 20 },
      ],
    });
    expect(riverCallResults(single)).toEqual([(90 - 20) / 20]);
    // Another seat's river call is counted only for that seat.
    expect(riverCallResults(single, 3)).toEqual([-1]);

    // A-1: seat 1 calls $20 on the river, seat 2 raises to $40, seat 1 calls again and wins $300. The flop call is
    // not counted.
    const twice = play({
      holes: { 1: ACES, 2: JUNK, 3: JUNK2 },
      actions: [
        { seat: 1, type: 'raise', amount: 20 },
        { seat: 2, type: 'raise', amount: 30 },
        { seat: 3, type: 'raise', amount: 40 },
        { seat: 1, type: 'call', amount: 20 },
        { seat: 2, type: 'call', amount: 10 },
        { seat: 2, type: 'bet', amount: 10 },
        { seat: 3, type: 'raise', amount: 20 },
        { seat: 1, type: 'call', amount: 20 },
        { seat: 2, type: 'call', amount: 10 },
        ...[2, 3, 1].map((seat): Action => ({ seat, type: 'check' })),
        { seat: 2, type: 'check' },
        { seat: 3, type: 'bet', amount: 20 },
        { seat: 1, type: 'call', amount: 20 },
        { seat: 2, type: 'raise', amount: 40 },
        { seat: 3, type: 'call', amount: 20 },
        { seat: 1, type: 'call', amount: 20 },
      ],
    });
    expect(twice.final.result?.awards.flatMap((a) => a.winners)).toEqual([
      { seat: 1, amount: 300 },
    ]);
    expect(riverCallResults(twice)).toEqual([13, 14]);
    expect(riverCallResults(twice)).toEqual(stackDiffs(twice));

    // Call then fold: (0 − 20) / 20.
    const calledThenFolded = play({
      holes: { 1: ACES, 2: JUNK, 3: JUNK2 },
      actions: [
        ...LIMPED,
        { seat: 2, type: 'check' },
        { seat: 3, type: 'bet', amount: 20 },
        { seat: 1, type: 'call', amount: 20 },
        { seat: 2, type: 'raise', amount: 40 },
        { seat: 3, type: 'call', amount: 20 },
        { seat: 1, type: 'fold' },
      ],
    });
    expect(riverCallResults(calledThenFolded)).toEqual([-1]);
    expect(stackDiffs(calledThenFolded)).toEqual([-1]);

    // Seat 1 calls, later re-raises to $60 and nobody calls: the $20 returned counts as won.
    const uncalled = play({
      holes: { 1: JUNK, 2: ACES, 3: KINGS },
      actions: [
        ...LIMPED,
        { seat: 2, type: 'check' },
        { seat: 3, type: 'bet', amount: 20 },
        { seat: 1, type: 'call', amount: 20 },
        { seat: 2, type: 'raise', amount: 40 },
        { seat: 3, type: 'fold' },
        { seat: 1, type: 'raise', amount: 60 },
        { seat: 2, type: 'fold' },
      ],
    });
    expect(uncalled.final.result?.returned).toEqual({ seat: 1, amount: 20 });
    // Won: the $130 pot plus the $20 returned; put in from the call on: $20 + $40.
    expect(riverCallResults(uncalled)).toEqual([(130 + 20 - 60) / 20]);
    expect(riverCallResults(uncalled)).toEqual(stackDiffs(uncalled));

    // Violating or abandoned hands count nothing.
    expect(riverCallResults({ ...twice, violations: 1 })).toEqual([]);
    expect(riverCallResults({ ...twice, final: { ...twice.final, result: null } })).toEqual([]);

    // Sit-and-go: divided by the hand's own big bet.
    const sngStakes = sitAndGoStakes(3);
    const sng = play({
      holes: { 1: ACES, 2: JUNK },
      stakes: sngStakes,
      game: 'sng',
      stacks: { 1: 1500, 2: 1500 },
      actions: [
        { seat: 1, type: 'call', amount: sngStakes.bigBlind - sngStakes.smallBlind },
        { seat: 2, type: 'check' },
        ...[2, 1, 2, 1].map((seat): Action => ({ seat, type: 'check' })),
        { seat: 2, type: 'bet', amount: sngStakes.bigBet },
        { seat: 1, type: 'call', amount: sngStakes.bigBet },
      ],
    });
    const sngPot = 2 * sngStakes.bigBlind + 2 * sngStakes.bigBet;
    expect(riverCallResults(sng)).toEqual([(sngPot - sngStakes.bigBet) / sngStakes.bigBet]);
    expect(riverCallResults(sng)).toEqual(stackDiffs(sng));
  });

  it('summary and report edges', () => {
    const empty = riverCallSummary([]);
    expect(empty).toEqual({ calls: 0, mean: null, lower: null, upper: null });
    expect(formatRiverCallReport(empty)).toEqual({
      passed: false,
      text:
        "River calls: seat 1 follows the advice, 0 river calls of a bot bet or raise, mean n/a big bets per call, 95% CI n/a to n/a (result = seat 1's net chips from the call to the end of the hand)\n" +
        'River call check: failed, no river calls of a bot bet or raise (REQ-114.3)\n',
    });

    const one = riverCallSummary([0]);
    expect(one).toEqual({ calls: 1, mean: 0, lower: null, upper: null });
    expect(formatRiverCallReport(one)).toEqual({
      passed: true,
      text:
        "River calls: seat 1 follows the advice, 1 river calls of a bot bet or raise, mean +0.00 big bets per call, 95% CI n/a to n/a (result = seat 1's net chips from the call to the end of the hand)\n" +
        'River call check: passed (REQ-114.3: mean at least 0)\n',
    });

    expect(formatRiverCallReport(riverCallSummary([1, -1])).passed).toBe(true);
    expect(formatRiverCallReport({ calls: 2, mean: -0, lower: -1, upper: 1 }).text).toContain(
      'mean +0.00 big bets',
    );
    const tiny = formatRiverCallReport({ calls: 3, mean: -0.004, lower: -1.2345, upper: 2.5 });
    expect(tiny.passed).toBe(false);
    expect(tiny.text).toContain('mean -0.00 big bets per call, 95% CI -1.23 to +2.50 (');
    expect(tiny.text).toContain(
      'River call check: failed, mean -0.00 big bets per call is below 0 (REQ-114.3)\n',
    );
    expect(formatRiverCallReport({ calls: 9, mean: 12.345, lower: 0.5, upper: 24 }).text).toContain(
      'mean +12.35 big bets per call, 95% CI +0.50 to +24.00 (',
    );
  });

  it('observed snapshot rules', () => {
    const snapshots: (readonly ObservedOpponent[])[] = [];
    const spy = (view: PlayerView, observed: readonly ObservedOpponent[]) => {
      snapshots.push(observed);
      return { move: view.legalActions[0] } as unknown as Recommendation;
    };
    const check = new RiverCallCheck(spy);
    const lineUp: LineUpSeat[] = [
      { seat: 1, kind: 'user', style: null, name: null },
      { seat: 2, kind: 'bot', style: 'Rock', name: 'Ann' },
      { seat: 3, kind: 'bot', style: 'Maniac', name: 'Bob' },
    ];
    const decide = () => {
      const view = { legalActions: [{ seat: 1, type: 'fold' }] } as unknown as PlayerView;
      check.userPolicy(CODE, 1)(view);
      return snapshots.at(-1);
    };
    expect(decide()).toEqual([]);

    // Seat 3 posts its whole $10 stack as the big blind and loses to seat 1's aces.
    const bust = play({
      holes: { 1: ACES, 2: JUNK, 3: ['Qs', 'Qh'] },
      stacks: { 1: 300, 2: 300, 3: 10 },
      actions: [
        { seat: 1, type: 'call', amount: 10 },
        { seat: 2, type: 'call', amount: 5 },
        ...[2, 1, 2, 1, 2, 1].map((seat): Action => ({ seat, type: 'check' })),
      ],
      lineUp,
    });
    expect(bust.final.players.find((p) => p.seat === 3)?.stack).toBe(0);

    // Without a line-up (or in a sit-and-go) a busted seat is kept.
    check.add({ ...bust, lineUp: undefined } as PlayedHand);
    expect(decide()?.map((o) => [o.seat, o.hands])).toEqual([
      [2, 1],
      [3, 1],
    ]);
    check.add({ ...bust, record: { ...bust.record, game: 'sng' } });
    expect(decide()?.map((o) => [o.seat, o.hands])).toEqual([
      [2, 2],
      [3, 2],
    ]);

    // A violating hand adds no counts.
    check.add({ ...bust, violations: 1, lineUp: undefined } as PlayedHand);
    expect(decide()?.map((o) => [o.seat, o.hands])).toEqual([
      [2, 2],
      [3, 2],
    ]);

    // Cash line-up: the busted bot's seat is absent in the next hand; seat 1 never appears.
    check.add(bust);
    const after = decide();
    expect(after?.map((o) => o.seat)).toEqual([2]);
    expect(after?.[0]?.hands).toBe(3);

    // The replacement bot's first hand counts.
    const next = play({
      holes: { 1: ACES, 2: JUNK, 3: JUNK2 },
      actions: [...LIMPED, ...[2, 3, 1].map((seat): Action => ({ seat, type: 'check' }))],
      lineUp,
    });
    check.add({ ...next, replaced: [3] as SeatNumber[] });
    expect(decide()?.map((o) => [o.seat, o.hands])).toEqual([
      [2, 4],
      [3, 1],
    ]);
  });

  it('parseArgs accepts --check-river-calls', () => {
    expect(parseArgs(['--lineup', 'mixed', '--check-river-calls'])).toEqual({
      kind: 'run',
      options: { hands: 10000, seed: 42, size: 6, game: 'cash', lineUp: 'Mixed' },
      checkRiverCalls: true,
    });
    expect(parseArgs(['--lineup', 'mixed'])).not.toHaveProperty('checkRiverCalls');
    expect(
      parseArgs(['--lineup', 'mixed', '--check-river-calls', '--check-styles', '--check-advice']),
    ).toMatchObject({ kind: 'run', checkRiverCalls: true, checkStyles: true, checkAdvice: true });
    expect(parseArgs(['--lineup', 'tag,rock', '--size', '2', '--check-river-calls'])).toMatchObject(
      { kind: 'run', checkRiverCalls: true },
    );

    let out = '';
    const code = main(
      [
        '--hands',
        '1',
        '--size',
        '2',
        '--lineup',
        'mixed',
        '--check-advice',
        '--check-styles',
        '--check-river-calls',
      ],
      { out: (t) => (out += t), err: () => undefined },
    );
    expect(out).toContain(
      'Options: --hands 1 --seed 42 --size 2 --lineup mixed --check-river-calls --check-styles --check-advice\n',
    );
    expect(out).toContain('Advice check: ');
    expect(out).toContain('River call check: ');
    expect(code).not.toBe(2);
  });
});
