// TASK-16.1: TAG bluffs the river with Air or a missed draw when a fold is likely enough.
import { describe, expect, it, vi } from 'vitest';
import type { EquityInput, EquityResult, HoleCards } from '../../src/advice/equity';
import {
  classifyCombo,
  estimateOpponentRanges,
  unseenCombos,
  type ObservedOpponent,
  type StrengthClass,
} from '../../src/advice/ranges';
import { recommend } from '../../src/advice/recommend';
import {
  breakEvenFoldRate,
  foldChance,
  foldShare,
  MAX_BLUFF_OPPONENTS,
} from '../../src/bots/bluff';
import { decideStyle } from '../../src/bots/decide';
import { CALLING_STATION_STYLE } from '../../src/bots/calling-station';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { ROCK_STYLE } from '../../src/bots/rock';
import { parseStyle, StyleValidationError } from '../../src/bots/style';
import { BOT_ADVICE, BOT_EQUITY, decideTag, TAG_STYLE, type TagOptions } from '../../src/bots/tag';
import { botDecisionSeed, botRandom } from '../../src/engine/bot-random';
import { parseCards, type Card } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import {
  applyAction,
  createHand,
  type Action,
  type HandState,
  type SeatNumber,
} from '../../src/engine/hand';
import { checkStep } from '../../src/engine/invariants';
import {
  playerView,
  showdownOf,
  type EarlierShowdown,
  type PlayerView,
} from '../../src/engine/player-view';
import { Xoshiro128 } from '../../src/engine/seeded-random';
import { handReplayCode, runPlaytest } from '../../src/playtest/runner';
import { handleAdviceRequest } from '../../src/table/advice-service';
import {
  applyUserAction,
  completedHand,
  countObserved,
  dealHand,
  nextHand,
  nextStep,
  rebuy,
  seatSession,
  stepBot,
  userObservedSnapshot,
  type CompletedHand,
  type ObservedCounts,
  type TableState,
} from '../../src/table/session';
import { checkOrCall } from '../support/session-play';
import tagStyle from '../../src/bots/styles/tag.json' with { type: 'json' };

vi.setConfig({ testTimeout: 60_000 });

/** Seat → combos that replace that seat's narrowed range; every estimateOpponentRanges call is recorded. */
const mock = vi.hoisted(() => ({
  ranges: new Map<number, readonly (readonly [number, number])[]>(),
  calls: [] as { observed: readonly unknown[] | undefined }[],
}));

vi.mock('../../src/advice/ranges', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/advice/ranges')>();
  return {
    ...actual,
    estimateOpponentRanges: (view: PlayerView, observed?: readonly ObservedOpponent[]) => {
      mock.calls.push({ observed });
      return actual.estimateOpponentRanges(view, observed).map((r) => {
        const combos = mock.ranges.get(r.seat);
        return combos === undefined ? r : { ...r, combos };
      });
    },
  };
});

const STAKES_4_8 = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
const ALL_CARDS: readonly Card[] = Array.from({ length: 52 }, (_, i) => i);
/** Button 1: SB 2, BB 3 (TAG), UTG 4, HJ 5, CO 6, BTN 1. Seat 3's hole cards sit at deck 1 and 7. */
const POSITIONS = [1, 7, 13, 14, 15, 17, 19];
const BOARD = '2h 7h 3c Jd 4s';
const TAG_SEAT = 3;

const TYPES = { f: 'fold', x: 'check', c: 'call', b: 'bet' } as const;

/** Seat 3's cards then the board at their deal positions; the other cards fill in order. */
function spotDeck(cards: string): Card[] {
  const fixed = new Map(parseCards(cards).map((card, i) => [POSITIONS[i], card]));
  const used = new Set(fixed.values());
  const filler = ALL_CARDS.filter((card) => !used.has(card));
  return Array.from({ length: 52 }, (_, i) => fixed.get(i) ?? (filler.shift() as Card));
}

/** TAG's view after `line`: tokens of seat, f/x/c/b (fold, check, call, bet) and amount, e.g. "2b4". */
function viewAfter(hole: string, line: string, stacks = [160, 160, 160, 160, 160, 160]) {
  let state = createHand({
    stakes: STAKES_4_8,
    seats: stacks.map((stack, i) => ({ seat: (i + 1) as SeatNumber, stack })),
    button: 1,
    deck: spotDeck(`${hole} ${BOARD}`),
  });
  for (const token of line.split(' ')) {
    const [, seat, t, amount] = /^(\d)([fxcb])(\d*)$/.exec(token) as RegExpExecArray;
    const type = TYPES[t as keyof typeof TYPES];
    const action = { seat: Number(seat), type, ...(amount ? { amount: Number(amount) } : {}) };
    const result = applyAction(state, action as Action);
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    state = result.state;
  }
  return playerView(state, TAG_SEAT);
}

/** Folds to the SB, who completes; BB checks; flop SB bets 4, BB calls; turn SB bets 8, BB calls: pot 32. */
const HEADS_UP = '4f 5f 6f 1f 2c2 3x 2b4 3c4 2b8 3c8';
const headsUp = (hole: string): PlayerView => viewAfter(hole, `${HEADS_UP} 2x`);
const facingBet = (): PlayerView => viewAfter('Kc 9d', `${HEADS_UP} 2b8`);
/** BTN calls too and calls every bet; river SB checks to TAG. */
const THREE_WAY = '4f 5f 6f 1c4 2c2 3x 2b4 3c4 1c4 2b8 3c8 1c8 2x';
const FOUR_WAY = '4f 5f 6c4 1c4 2c2 3x 2b4 3c4 6c4 1c4 2b8 3c8 6c8 1c8 2x';

/** Every equity run returns `pct` percent for the hero. */
const fixed =
  (pct: number) =>
  (input: EquityInput): EquityResult => ({
    hero: { win: pct / 100, tie: 0, equity: pct / 100 },
    opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
    method: 'exact',
    trials: 1,
  });

const BOARD_CARDS = parseCards(BOARD);
const combos = (...texts: string[]): HoleCards[] =>
  texts.map((t) => parseCards(t) as unknown as HoleCards);
const classOf = (combo: HoleCards): StrengthClass => classifyCombo(combo, BOARD_CARDS);
const folds = (combo: HoleCards): boolean => ['air', 'draw'].includes(classOf(combo));

/** Unseen combos (hero Kc 9d and the board dead) of `cls`, the first `n`. */
function pool(cls: StrengthClass, n: number): HoleCards[] {
  const found = unseenCombos([...parseCards('Kc 9d'), ...BOARD_CARDS]).filter(
    (c) => classOf(c) === cls,
  );
  expect(found.length, cls).toBeGreaterThanOrEqual(n);
  return found.slice(0, n);
}

/** A range of `size` combos with `foldCount` Air or Draw and the rest Pair. */
function rangeOf(size: number, foldCount: number): HoleCards[] {
  return [...pool('air', foldCount), ...pool('pair', size - foldCount)];
}

/** One Air combo (Qs Ts) among 5: fold share 0.20. */
const SB_RANGE = combos('5s 6s', 'Js Tc', 'Ac Jc', 'Kd 4d', 'Qs Ts');

const PROBABILITY = TAG_STYLE.bluffs.get('river-bluff')?.probability ?? Number.NaN;
const firstSeed = (test: (u: number) => boolean): number => {
  for (let seed = 0; ; seed++) if (test(botRandom(seed).nextUint32())) return seed;
};
const BELOW = firstSeed((u) => u < PROBABILITY * 2 ** 32);
const ABOVE = firstSeed((u) => u >= PROBABILITY * 2 ** 32);

const valueMove = (view: PlayerView, pct: number): Action =>
  recommend(view, { ...BOT_ADVICE, equity: fixed(pct) }).move;

function withRanges<T>(ranges: [number, HoleCards[]][], run: () => T): T {
  mock.ranges.clear();
  for (const [seat, range] of ranges) mock.ranges.set(seat, range);
  try {
    return run();
  } finally {
    mock.ranges.clear();
  }
}

describe('TASK-16.1 TAG river bluff', () => {
  it('AC#1 TAG bets 1 big bet on the river with Air or a missed draw when the fold share meets the break-even rate', () => {
    expect(SB_RANGE.map(classOf)).toEqual(['strong', 'pair', 'pair', 'pair', 'air']);
    for (const [hole, cls] of [
      ['Kc 9d', 'air'],
      ['Qh 9h', 'draw'],
    ] as const) {
      const view = headsUp(hole);
      expect(classifyCombo(view.holeCards, view.board), hole).toBe(cls);
      expect(view.actions.reduce((sum, a) => sum + a.added, 0)).toBe(32);
      withRanges([[2, SB_RANGE]], () => {
        expect(valueMove(view, 5), hole).toEqual({ seat: 3, type: 'check' });
        const bet: Action = { seat: 3, type: 'bet', amount: 8 };
        expect(decideTag(view, { equity: fixed(5), random: botRandom(BELOW) }), hole).toEqual(bet);
        expect(breakEvenFoldRate(view, bet)).toBeCloseTo(0.2, 12);
        expect(foldChance(view)).toBeCloseTo(0.2, 12);
      });
    }
  });

  it('AC#2 a high roll, a Pair or Strong hand or a river bet already made leaves the value decision', () => {
    withRanges([[2, SB_RANGE]], () => {
      const air = headsUp('Kc 9d');
      expect(decideTag(air, { equity: fixed(5), random: botRandom(ABOVE) })).toEqual(
        valueMove(air, 5),
      );
      for (const [hole, cls] of [
        ['Kc 7d', 'pair'],
        ['7c 7d', 'strong'],
      ] as const) {
        const view = headsUp(hole);
        expect(classifyCombo(view.holeCards, view.board), hole).toBe(cls);
        expect(valueMove(view, 5), hole).toEqual({ seat: 3, type: 'check' });
        expect(decideTag(view, { equity: fixed(5), random: botRandom(BELOW) }), hole).toEqual({
          seat: 3,
          type: 'check',
        });
      }
      const facing = facingBet();
      for (const pct of [5, 50]) {
        const value = valueMove(facing, pct);
        expect(['fold', 'call']).toContain(value.type);
        expect(decideTag(facing, { equity: fixed(pct), random: botRandom(BELOW) })).toEqual(value);
      }
    });
  });

  it('AC#3 two opponents with fold chance 0.20 get a bluff and three opponents never do', () => {
    expect(MAX_BLUFF_OPPONENTS).toBe(2);
    const three = viewAfter('Kc 9d', THREE_WAY);
    expect(three.actions.reduce((sum, a) => sum + a.added, 0)).toBeGreaterThanOrEqual(32);
    withRanges(
      [
        [1, rangeOf(10, 5)],
        [2, rangeOf(10, 4)],
      ],
      () => {
        expect(foldChance(three)).toBeCloseTo(0.2, 12);
        expect(valueMove(three, 5)).toEqual({ seat: 3, type: 'check' });
        expect(decideTag(three, { equity: fixed(5), random: botRandom(BELOW) })).toEqual({
          seat: 3,
          type: 'bet',
          amount: 8,
        });
      },
    );

    const four = viewAfter('Kc 9d', FOUR_WAY);
    expect(four.players.filter((p) => p.seat !== 3 && !p.folded)).toHaveLength(3);
    withRanges(
      [
        [1, rangeOf(10, 10)],
        [2, rangeOf(10, 10)],
        [6, rangeOf(10, 10)],
      ],
      () => {
        expect(foldChance(four)).toBe(1);
        for (let seed = 0; seed < 20; seed++) {
          expect(
            decideTag(four, { equity: fixed(5), random: botRandom(seed) }),
            `seed ${seed}`,
          ).toEqual(valueMove(four, 5));
        }
      },
    );

    // Two live opponents, one all-in: a bet cannot make it fold, so the fold chance is 0 (A-1).
    const allIn = viewAfter('Kc 9d', THREE_WAY, [16, 160, 160, 160, 160, 160]);
    expect(allIn.players.find((p) => p.seat === 1)?.allIn).toBe(true);
    withRanges(
      [
        [1, rangeOf(10, 10)],
        [2, rangeOf(10, 10)],
      ],
      () => {
        expect(foldChance(allIn)).toBe(0);
        expect(decideTag(allIn, { equity: fixed(5), random: botRandom(BELOW) })).toEqual(
          valueMove(allIn, 5),
        );
      },
    );
  });

  it('AC#4 fold share 0.19 against a break-even rate of 0.20 checks', () => {
    const view = headsUp('Kc 9d');
    const range = rangeOf(100, 19);
    expect(range.filter(folds)).toHaveLength(19);
    withRanges([[2, range]], () => {
      expect(foldChance(view)).toBeCloseTo(0.19, 12);
      expect(breakEvenFoldRate(view, { seat: 3, type: 'bet', amount: 8 })).toBeCloseTo(0.2, 12);
      expect(decideTag(view, { equity: fixed(5), random: botRandom(BELOW) })).toEqual({
        seat: 3,
        type: 'check',
      });
    });
  });

  it('AC#5 fold share is the Air and missed-draw share of the narrowed range and fold chance multiplies them', () => {
    const range = [
      ...pool('strong', 28),
      ...pool('pair', 50),
      ...pool('draw', 12),
      ...pool('air', 30),
    ];
    expect(range).toHaveLength(120);
    const counts = new Map<StrengthClass, number>();
    for (const c of range) counts.set(classOf(c), (counts.get(classOf(c)) ?? 0) + 1);
    expect(Object.fromEntries(counts)).toEqual({ strong: 28, pair: 50, draw: 12, air: 30 });
    expect(foldShare(range, BOARD_CARDS)).toBeCloseTo(0.35, 12);
    expect(foldShare([], BOARD_CARDS)).toBe(0);

    const three = viewAfter('Kc 9d', THREE_WAY);
    withRanges(
      [
        [1, range],
        [2, range],
      ],
      () => expect(foldChance(three)).toBeCloseTo(0.1225, 12),
    );

    for (const view of [three, headsUp('Qh 9h')]) {
      const product = estimateOpponentRanges(view).reduce(
        (p, r) => p * foldShare(r.combos, view.board),
        1,
      );
      expect(foldChance(view)).toBe(product);
    }
  });

  it('AC#6 value bets and raises stand and every changed move is a bet, never a fold or call', () => {
    const river: { view: PlayerView; seed: number }[] = [];
    let hand = 1;
    runPlaytest(
      { hands: 300, seed: 42, size: 6 },
      () => {
        hand++;
      },
      {
        onAction: (step) => {
          if (step.before.street === 'river') {
            const view = playerView(step.before, step.action.seat);
            const seed = botDecisionSeed(handReplayCode(42, hand), view);
            expect(step.action).toEqual(decideTag(view, { random: botRandom(seed) }));
            river.push({ view, seed });
          }
          return checkStep(step);
        },
      },
    );
    river.push({ view: facingBet(), seed: BELOW });
    expect(river.length).toBeGreaterThan(100);

    let bluffs = 0;
    let valueAggression = 0;
    for (const { view, seed } of river) {
      const value = recommend(view, { ...BOT_ADVICE, equity: BOT_EQUITY }).move;
      if (value.type === 'bet' || value.type === 'raise') valueAggression++;
      for (const s of [seed, ...Array.from({ length: 10 }, (_, i) => i)]) {
        const move = decideTag(view, { random: botRandom(s) });
        if (value.type === 'bet' || value.type === 'raise') {
          expect(move).toEqual(value);
        } else if (JSON.stringify(move) !== JSON.stringify(value)) {
          expect(value.type).toBe('check');
          expect(move.type).toBe('bet');
          expect(move).toEqual(view.legalActions.find((a) => a.type === 'bet'));
          bluffs++;
        }
      }
    }
    expect(valueAggression).toBeGreaterThan(0);
    expect(bluffs).toBeGreaterThan(0);
  });

  it('AC#6 only TAG has a river-bluff rule', () => {
    // TASK-16.8: the Maniac now has the three bluff rules (REQ-111.3); Rock and Calling station still have none.
    // TASK-16.9: the Rock now authors its rules, with a river-bluff probability of 0 (REQ-111.2).
    // TASK-16.14: the Calling station now authors a river-bluff rule with probability 0 (REQ-111.5).
    expect(CALLING_STATION_STYLE.bluffs.get('river-bluff')?.probability).toBe(0);
    expect(ROCK_STYLE.bluffs.get('river-bluff')?.probability).toBe(0);
    expect(MANIAC_STYLE.bluffs.size).toBe(3);
    const view = headsUp('Kc 9d');
    // With SB_RANGE TAG bluffs; with an all-Pair range (fold share 0) it cannot. Other styles play the same move
    // under both ranges, so no river-bluff rule acts for them.
    const valueOnly = rangeOf(5, 0);
    const tagBluff = withRanges([[2, SB_RANGE]], () => decideStyle(view, 'TAG', botRandom(BELOW)));
    expect(tagBluff).toEqual({ seat: 3, type: 'bet', amount: 8 });
    expect(withRanges([[2, valueOnly]], () => decideStyle(view, 'TAG', botRandom(BELOW)))).toEqual({
      seat: 3,
      type: 'check',
    });
    // TASK-16.8: the Maniac's river bluff has no fold-chance condition (REQ-110.4 v1.4), so it bets under the
    // all-Pair range too.
    expect(
      withRanges([[2, valueOnly]], () => decideStyle(view, 'Maniac', botRandom(BELOW))),
    ).toEqual(tagBluff);
    for (const style of ['Rock', 'Calling station'] as const) {
      const bluffable = withRanges([[2, SB_RANGE]], () =>
        decideStyle(view, style, botRandom(BELOW)),
      );
      const unbluffable = withRanges([[2, valueOnly]], () =>
        decideStyle(view, style, botRandom(BELOW)),
      );
      expect(bluffable, style).toEqual(unbluffable);
    }
  });

  it('AC#7 tag.json holds the river-bluff probability with a justification and a copy without one is rejected', () => {
    const rule = TAG_STYLE.bluffs.get('river-bluff');
    expect(rule).toBeDefined();
    expect(rule?.probability).toBeGreaterThan(0);
    expect(rule?.probability).toBeLessThanOrEqual(1);
    expect((rule?.justification.match(/\p{L}+/gu) ?? []).length).toBeGreaterThanOrEqual(10);

    const copy = structuredClone(tagStyle) as { bluffs: { justification?: string }[] };
    for (const b of copy.bluffs) delete b.justification;
    let problems: readonly string[] = [];
    try {
      parseStyle(copy, 'tag.json');
    } catch (error) {
      expect(error).toBeInstanceOf(StyleValidationError);
      problems = (error as StyleValidationError).problems;
    }
    // TASK-16.3: tag.json now also holds the continuation-bet rule, so both justifications are missing.
    expect(problems).toEqual([
      'tag.json: style TAG bluff rule river-bluff has no justification (at least 10 words)',
      'tag.json: style TAG bluff rule continuation-bet has no justification (at least 10 words)',
      // TASK-16.4: tag.json now also holds the semi-bluff rule, so its justification is missing too.
      'tag.json: style TAG bluff rule semi-bluff has no justification (at least 10 words)',
    ]);
  });

  it('AC#8 the same view and seed give the same decision after 30 observed hands and other hands', () => {
    const random = new Xoshiro128(42);
    const policy = (v: PlayerView): Action =>
      v.legalActions[random.nextUint32() % v.legalActions.length] as Action;
    let table: TableState = seatSession();
    let counts: ObservedCounts = {};
    let snapshot: ObservedOpponent[] = [];
    const showdowns: EarlierShowdown[] = [];
    for (let n = 1; n <= 200 && !snapshot.some((o) => o.hands >= 30); n++) {
      if (nextStep(table) === 'rebuy') table = rebuy(table);
      table = dealHand(table, replayCodeFromWords([n, 7, 7, 7]));
      while (nextStep(table) !== 'done') {
        const hand = table.hand as HandState;
        table =
          nextStep(table) === 'bot'
            ? stepBot(table, policy)
            : applyUserAction(table, checkOrCall(hand));
      }
      const shown = showdownOf(table.hand as HandState);
      if (shown !== null) showdowns.push(shown);
      counts = countObserved(counts, completedHand(table) as CompletedHand);
      table = nextHand(table);
      snapshot = userObservedSnapshot(table, counts);
    }
    expect(snapshot.some((o) => o.hands >= 30)).toBe(true);
    expect(showdowns.length).toBeGreaterThan(0);

    const view = headsUp('Kc 9d');
    const seed = BELOW;
    withRanges([[2, SB_RANGE]], () => {
      mock.calls.length = 0;
      const direct = decideTag(view, { random: botRandom(seed) });
      expect(direct).toEqual({ seat: 3, type: 'bet', amount: 8 });
      const observed = decideTag(view, {
        random: botRandom(seed),
        observedOpponents: snapshot,
      } as TagOptions);
      const remembered = decideTag(
        { ...view, earlierShowdowns: showdowns },
        { random: botRandom(seed) },
      );
      const worker = handleAdviceRequest({ id: 1, kind: 'bot', view, style: 'TAG', seed });
      expect(observed).toEqual(direct);
      expect(remembered).toEqual(direct);
      expect(worker).toEqual({ id: 1, ok: true, value: direct });
      expect(mock.calls.length).toBeGreaterThan(0);
      for (const call of mock.calls) {
        expect(call.observed === undefined || call.observed.length === 0).toBe(true);
      }
    });
  });
});
