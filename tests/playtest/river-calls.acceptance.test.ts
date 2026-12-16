import { describe, expect, it } from 'vitest';
import type { ObservedOpponent } from '../../src/advice/ranges';
import type { Recommendation } from '../../src/advice/recommend';
import { decideTagTraced } from '../../src/bots/tag';
import { botDecisionSeed, botRandom } from '../../src/engine/bot-random';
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
import { observedSnapshot, userAdvice, type AdviseFn } from '../../src/playtest/advice-check';
import { main } from '../../src/playtest/cli';
import {
  formatRiverCallReport,
  RiverCallCheck,
  riverCallResults,
  riverCallSummary,
} from '../../src/playtest/river-calls';
import { runPlaytest, type PlayedHand, type PolicyFactory } from '../../src/playtest/runner';
import { STYLE_BANDS } from '../../src/playtest/style-check';
import {
  addStyleCounts,
  EMPTY_STYLE_COUNTS,
  handStyleCounts,
  type StyleCounts,
} from '../../src/stats/style-stats';

// Advice decisions are 6-9x slower under coverage in `npm test` (as check-advice.acceptance.test.ts).
const TIMEOUT_MS = 300_000;
const RIVER_LINE =
  /^River calls: seat 1 follows the advice, (\d+) river calls of a bot bet or raise, mean ([+-]\d+\.\d\d) big bets per call, 95% CI ([+-]\d+\.\d\d) to ([+-]\d+\.\d\d) \(result = seat 1's net chips from the call to the end of the hand\)$/;
const PASSED = 'River call check: passed (REQ-114.3: mean at least 0)';

function capture(argv: string[], advise?: AdviseFn) {
  let out = '';
  let err = '';
  const io = { out: (t: string) => (out += t), err: (t: string) => (err += t) };
  const code = main(argv, io, {}, STYLE_BANDS, advise);
  return { code, out, err, lines: out.split('\n') };
}

const runArgv = (hands: number) => [
  '--hands',
  String(hands),
  '--seed',
  '42',
  '--lineup',
  'mixed',
  '--size',
  '6',
];

const signed = (value: number): string => {
  const text = value.toFixed(2);
  return text.startsWith('-') ? text : `+${text}`;
};

/** Independent recount: seat 1 on userAdvice with the A-3 snapshot; each river call's result is seat 1's final
 *  stack minus its stack just before the call, in big bets. */
function recount(hands: number): number[] {
  const counts = new Map<SeatNumber, StyleCounts>();
  const results: number[] = [];
  const userPolicy: PolicyFactory = (_code, seat) => (view) =>
    userAdvice(view, observedSnapshot(counts, seat)).move;
  runPlaytest({ hands, seed: 42, size: 6, lineUp: 'Mixed', userPolicy }, (hand) => {
    const { result, actions, players } = hand.final;
    if (hand.violations > 0 || result === null) return;
    const me = players.find((p) => p.seat === 1);
    if (me !== undefined) {
      let stack = me.startingStack;
      for (const action of actions) {
        if (action.seat !== 1) continue;
        if (action.street === 'river' && action.type === 'call') {
          results.push((me.stack - stack) / hand.record.stakes.bigBet);
        }
        stack -= action.added;
      }
    }
    for (const { seat } of hand.record.seats) {
      const statHand = { seats: hand.record.seats, actions, board: hand.final.board, result };
      counts.set(
        seat,
        addStyleCounts(counts.get(seat) ?? EMPTY_STYLE_COUNTS, handStyleCounts(statHand, seat)),
      );
    }
    for (const s of hand.lineUp ?? []) {
      if (s.kind === 'bot' && (players.find((p) => p.seat === s.seat)?.stack ?? 0) === 0) {
        counts.delete(s.seat);
      }
    }
  });
  return results;
}

const STAKES: Stakes = { smallBlind: 5, bigBlind: 10, smallBet: 10, bigBet: 20 };
const BOARD = ['3s', '8h', '9c', 'Jd', 'Kc'];

/** A heads-up $5/$10 hand (button seat 1) played through the engine; `seat1Wins` picks who holds the aces. */
function headsUp(actions: Action[], seat1Wins: boolean): PlayedHand {
  const [aces, junk] = [
    ['As', 'Ah'],
    ['2c', '7d'],
  ];
  const [one, two] = (seat1Wins ? [aces, junk] : [junk, aces]) as [string[], string[]];
  // Deal order: seat 2, seat 1; then burn, flop, burn, turn, burn, river (D-5).
  const top = [two[0], one[0], two[1], one[1], '4d', BOARD[0], BOARD[1], BOARD[2], '5d']
    .concat([BOARD[3], '6d', BOARD[4]])
    .map((c) => parseCard(c as string));
  const deck: Card[] = [
    ...top,
    ...Array.from({ length: 52 }, (_, c) => c).filter((c) => !top.includes(c)),
  ];
  const seats = [
    { seat: 1, stack: 300 },
    { seat: 2, stack: 300 },
  ];
  let state: HandState = createHand({ stakes: STAKES, seats, button: 1, deck });
  for (const action of actions) {
    const applied = applyAction(state, action);
    if (!applied.ok) throw new Error(applied.error.message);
    state = applied.state;
  }
  return {
    number: 1,
    record: {
      replayCode: '000000000000002a0000000000000001' as ReplayCode,
      stakes: STAKES,
      seats,
      button: 1,
      actions,
      game: 'cash',
      size: 2,
    },
    final: state,
    violations: 0,
    violation: null,
    dealViolations: [],
  };
}

const PREFLOP: Action[] = [
  { seat: 1, type: 'raise', amount: 20 },
  { seat: 2, type: 'raise', amount: 30 },
  { seat: 1, type: 'call', amount: 10 },
];
/** Flop: seat 2 bets $10, seat 1 calls; turn: seat 2 bets, seat 1 calls; river: seat 1 bets $20, seat 2 raises to
 *  $40, seat 1 calls $20. The pot is $200. */
const RAISED_RIVER: Action[] = [
  ...PREFLOP,
  { seat: 2, type: 'bet', amount: 10 },
  { seat: 1, type: 'call', amount: 10 },
  { seat: 2, type: 'bet', amount: 20 },
  { seat: 1, type: 'call', amount: 20 },
  { seat: 2, type: 'check' },
  { seat: 1, type: 'bet', amount: 20 },
  { seat: 2, type: 'raise', amount: 40 },
  { seat: 1, type: 'call', amount: 20 },
];
/** Checked to the river, where seat 2 bets $20 and seat 1 calls. */
const CALLED_RIVER: Action[] = [
  ...PREFLOP,
  { seat: 2, type: 'check' },
  { seat: 1, type: 'check' },
  { seat: 2, type: 'check' },
  { seat: 1, type: 'check' },
  { seat: 2, type: 'bet', amount: 20 },
  { seat: 1, type: 'call', amount: 20 },
];

describe('river calls against bot bets (REQ-114.3)', () => {
  it(
    "AC#1 the flag prints seat 1's river calls with mean and 95% CI and exits 0",
    () => {
      const run = capture([...runArgv(600), '--check-river-calls']);
      expect(run.err).toBe('');
      expect(run.lines.find((line) => line.startsWith('Options: '))).toBe(
        'Options: --hands 600 --seed 42 --size 6 --lineup mixed --check-river-calls',
      );
      expect(run.lines).toContain('Invariant violations: 0');
      const index = run.lines.findIndex((line) => RIVER_LINE.test(line));
      expect(run.lines.filter((line) => RIVER_LINE.test(line))).toHaveLength(1);
      const [, count, mean, lower, upper] = RIVER_LINE.exec(
        run.lines[index] as string,
      ) as RegExpExecArray;
      expect(run.lines[index + 1]).toBe(PASSED);
      expect(Number(mean)).toBeGreaterThanOrEqual(0);
      expect(run.code).toBe(0);

      const results = recount(600);
      const n = results.length;
      expect(n).toBeGreaterThanOrEqual(1);
      expect(Number(count)).toBe(n);
      const m = results.reduce((a, b) => a + b, 0) / n;
      expect(mean).toBe(signed(m));
      if (n >= 2) {
        const s = Math.sqrt(results.reduce((a, r) => a + (r - m) ** 2, 0) / (n - 1));
        const half = (1.96 * s) / Math.sqrt(n);
        expect(lower).toBe(signed(m - half));
        expect(upper).toBe(signed(m + half));
      }
    },
    TIMEOUT_MS,
  );

  it(
    'AC#2 a mean below 0 prints a REQ-114.3 failure line and exits 1',
    () => {
      const report = formatRiverCallReport({ calls: 100, mean: -0.01, lower: -0.3, upper: 0.28 });
      expect(report.passed).toBe(false);
      expect(report.text).toBe(
        "River calls: seat 1 follows the advice, 100 river calls of a bot bet or raise, mean -0.01 big bets per call, 95% CI -0.30 to +0.28 (result = seat 1's net chips from the call to the end of the hand)\n" +
          'River call check: failed, mean -0.01 big bets per call is below 0 (REQ-114.3)\n',
      );

      const neverCalls: AdviseFn = (view) => {
        const legal = view.legalActions;
        const move =
          legal.find((a) => a.type === 'fold') ??
          legal.find((a) => a.type === 'check') ??
          (legal[0] as Action);
        return { move } as unknown as Recommendation;
      };
      const run = capture([...runArgv(50), '--check-river-calls'], neverCalls);
      expect(run.err).toBe('');
      expect(run.out).toContain(
        'River call check: failed, no river calls of a bot bet or raise (REQ-114.3)\n',
      );
      expect(run.lines).toContain('Invariant violations: 0');
      expect(run.code).toBe(1);
    },
    TIMEOUT_MS,
  );

  it("AC#3 only seat 1's river calls of a bot bet or raise count", () => {
    const raised = headsUp(RAISED_RIVER, true);
    expect(raised.final.result?.endedBy).toBe('showdown');
    expect(raised.final.actions.filter((a) => a.seat === 1 && a.type === 'call')).toHaveLength(4);
    expect(riverCallResults(raised)).toHaveLength(1);
    expect(riverCallResults(headsUp(CALLED_RIVER, false))).toHaveLength(1);
  });

  it("AC#4 a call's result is net chips from the call to the end of the hand in big bets", () => {
    const won = headsUp(RAISED_RIVER, true);
    expect(won.final.result?.awards).toEqual([
      { pot: 0, amount: 200, winners: [{ seat: 1, amount: 200 }] },
    ]);
    expect(riverCallResults(won)).toEqual([9]);
    const lost = headsUp(CALLED_RIVER, false);
    expect(lost.final.result?.awards.flatMap((a) => a.winners)).toEqual([{ seat: 2, amount: 100 }]);
    expect(riverCallResults(lost)).toEqual([-1]);

    const summary = riverCallSummary([9, -1]);
    const half = (1.96 * Math.sqrt(50)) / Math.sqrt(2);
    expect(summary.calls).toBe(2);
    expect(summary.mean).toBe(4);
    expect(Math.abs((summary.lower as number) - (4 - half))).toBeLessThan(1e-9);
    expect(Math.abs((summary.upper as number) - (4 + half))).toBeLessThan(1e-9);
    expect(signed(summary.lower as number)).toBe('-5.80');
    expect(signed(summary.upper as number)).toBe('+13.80');
  });

  it(
    "AC#5 the advice-following seat plays the advice move where TAG's bluff rules would bet",
    () => {
      const seen: { view: PlayerView; code: ReplayCode; advice: Recommendation }[] = [];
      let code = '' as ReplayCode;
      const spy: AdviseFn = (view: PlayerView, observed: readonly ObservedOpponent[]) => {
        const advice = userAdvice(view, observed);
        seen.push({ view, code, advice });
        return advice;
      };
      const check = new RiverCallCheck(spy);
      const userPolicy: PolicyFactory = (handCode, seat) => {
        const policy = check.userPolicy(handCode, seat);
        return (view) => {
          code = handCode;
          return policy(view);
        };
      };
      const played: Action[] = [];
      runPlaytest({ hands: 300, seed: 42, size: 6, lineUp: 'Mixed', userPolicy }, (hand) => {
        played.push(...hand.record.actions.filter((a) => a.seat === 1));
        check.add(hand);
      });
      expect(played.length).toBeGreaterThan(0);
      expect(played).toEqual(seen.map((s) => s.advice.move));

      const bluffSpots = seen.filter(({ view, code: c }) => {
        if (view.street === 'preflop') return false;
        const tag = decideTagTraced(view, { random: botRandom(botDecisionSeed(c, view)) });
        return tag.bluff !== null && (tag.action.type === 'bet' || tag.action.type === 'raise');
      });
      expect(bluffSpots.length).toBeGreaterThanOrEqual(1);
      const differing = bluffSpots.filter(({ view, code: c, advice }) => {
        const tag = decideTagTraced(view, { random: botRandom(botDecisionSeed(c, view)) });
        return advice.move.type !== tag.action.type;
      });
      expect(differing.length).toBeGreaterThanOrEqual(1);
    },
    TIMEOUT_MS,
  );

  it(
    'without the flag seat 1 still plays TAG and no river-call lines print',
    () => {
      const failure = new Error('advice consulted');
      const throwing: AdviseFn = () => {
        throw failure;
      };
      const plain = capture(runArgv(200));
      const seamed = capture(runArgv(200), throwing);
      expect(plain.code).toBe(0);
      expect(seamed.code).toBe(0);
      expect(seamed.out).toBe(plain.out);
      expect(plain.lines.some((line) => line.startsWith('River call'))).toBe(false);
      expect(plain.lines.find((line) => line.startsWith('Options: '))).toBe(
        'Options: --hands 200 --seed 42 --size 6 --lineup mixed',
      );
      expect(() => capture([...runArgv(200), '--check-river-calls'], throwing)).toThrow(failure);
    },
    TIMEOUT_MS,
  );
});
