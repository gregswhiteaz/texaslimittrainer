// TASK-16.3: TAG makes continuation-bet bluffs on the flop with Air.
import { describe, expect, it, vi } from 'vitest';
import type { EquityInput, EquityResult, HoleCards } from '../../src/advice/equity';
import {
  classifyCombo,
  estimateOpponentRanges,
  unseenCombos,
  type StrengthClass,
} from '../../src/advice/ranges';
import { recommend } from '../../src/advice/recommend';
import {
  breakEvenFoldRate,
  foldChance,
  foldShare,
  madeLastPreflopRaise,
} from '../../src/bots/bluff';
import { CALLING_STATION_STYLE } from '../../src/bots/calling-station';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { ROCK_STYLE } from '../../src/bots/rock';
import { parseStyle, StyleValidationError } from '../../src/bots/style';
import { BOT_ADVICE, BOT_EQUITY, decideTag, TAG_STYLE } from '../../src/bots/tag';
import { botDecisionSeed, botRandom } from '../../src/engine/bot-random';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { checkStep } from '../../src/engine/invariants';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import type { BetRecord } from '../../src/playtest/bet-record';
import { handReplayCode, runPlaytest } from '../../src/playtest/runner';
import { expectedSemiBluffMove } from '../support/semi-bluff-oracle';
import tagStyle from '../../src/bots/styles/tag.json' with { type: 'json' };

vi.setConfig({ testTimeout: 60_000 });

/** Seat → combos that replace that seat's narrowed range. */
const mock = vi.hoisted(() => ({
  ranges: new Map<number, readonly (readonly [number, number])[]>(),
}));

vi.mock('../../src/advice/ranges', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/advice/ranges')>();
  return {
    ...actual,
    estimateOpponentRanges: (view: PlayerView) =>
      actual.estimateOpponentRanges(view).map((r) => {
        const combos = mock.ranges.get(r.seat);
        return combos === undefined ? r : { ...r, combos };
      }),
  };
});

const STAKES_4_8 = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
const ALL_CARDS: readonly Card[] = Array.from({ length: 52 }, (_, i) => i);
const BOARD = '2h 7h 3c';
const BOARD_CARDS = parseCards(BOARD);
const TYPES = { f: 'fold', x: 'check', c: 'call', b: 'bet', r: 'raise' } as const;

/** Button 1: seat s's hole cards sit at deck (s - 2) mod 6 and +6; the flop at 13-15. */
function spotDeck(seat: number, hole: string): Card[] {
  const first = (seat + 4) % 6;
  const positions = [first, first + 6, 13, 14, 15];
  const fixed = new Map(parseCards(`${hole} ${BOARD}`).map((card, i) => [positions[i], card]));
  const used = new Set(fixed.values());
  const filler = ALL_CARDS.filter((card) => !used.has(card));
  return Array.from({ length: 52 }, (_, i) => fixed.get(i) ?? (filler.shift() as Card));
}

/** `seat`'s view after `line`: tokens of seat, f/x/c/b/r and amount, e.g. "2r8" (raise to 8). */
function viewAfter(seat: number, hole: string, line: string): PlayerView {
  let state = createHand({
    stakes: STAKES_4_8,
    seats: Array.from({ length: 6 }, (_, i) => ({ seat: (i + 1) as SeatNumber, stack: 160 })),
    button: 1,
    deck: spotDeck(seat, hole),
  });
  for (const token of line.split(' ')) {
    const [, s, t, amount] = /^(\d)([fxcbr])(\d*)$/.exec(token) as RegExpExecArray;
    const type = TYPES[t as keyof typeof TYPES];
    const action = { seat: Number(s), type, ...(amount ? { amount: Number(amount) } : {}) };
    const result = applyAction(state, action as Action);
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    state = result.state;
  }
  const view = playerView(state, seat as SeatNumber);
  expect(view.street).toBe('flop');
  return view;
}

/** UTG limps, TAG (SB, seat 2) raises to 8, BB folds, UTG calls: pot 20. */
const HEADS_UP = '4c4 5f 6f 1f 2r8 3f 4c4';
const TWO_LIVE = '4c4 5c4 6f 1f 2r8 3f 4c4 5c4';
const THREE_LIVE = '4c4 5c4 6c4 1f 2r8 3f 4c4 5c4 6c4';
const headsUp = (hole = 'Kc 9d'): PlayerView => viewAfter(2, hole, HEADS_UP);

/** Every equity run returns `pct` percent for the hero. */
const fixed =
  (pct: number) =>
  (input: EquityInput): EquityResult => ({
    hero: { win: pct / 100, tie: 0, equity: pct / 100 },
    opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
    method: 'exact',
    trials: 1,
  });

const classOf = (combo: HoleCards): StrengthClass => classifyCombo(combo, BOARD_CARDS);

/** The first `n` unseen combos (hero Kc 9d and the board dead) of `cls`. */
function pool(cls: StrengthClass, n: number): HoleCards[] {
  const found = unseenCombos([...parseCards('Kc 9d'), ...BOARD_CARDS]).filter(
    (c) => classOf(c) === cls,
  );
  expect(found.length, cls).toBeGreaterThanOrEqual(n);
  return found.slice(0, n);
}

/** A range of `size` combos with `air` Air and the rest Pair. */
const rangeOf = (size: number, air: number): HoleCards[] => [
  ...pool('air', air),
  ...pool('pair', size - air),
];

const PROBABILITY = TAG_STYLE.bluffs.get('continuation-bet')?.probability ?? Number.NaN;
const firstSeed = (test: (u: number) => boolean): number => {
  for (let seed = 0; ; seed++) if (test(botRandom(seed).nextUint32())) return seed;
};
const BELOW = firstSeed((u) => u < PROBABILITY * 2 ** 32);
const ABOVE = firstSeed((u) => u >= PROBABILITY * 2 ** 32);
const SEEDS = Array.from({ length: 20 }, (_, i) => i);

const valueMove = (view: PlayerView, pct: number): Action =>
  recommend(view, { ...BOT_ADVICE, equity: fixed(pct) }).move;
const tag = (view: PlayerView, seed: number, pct = 5): Action =>
  decideTag(view, { equity: fixed(pct), random: botRandom(seed) });

function withRanges<T>(ranges: [number, HoleCards[]][], run: () => T): T {
  mock.ranges.clear();
  for (const [seat, range] of ranges) mock.ranges.set(seat, range);
  try {
    return run();
  } finally {
    mock.ranges.clear();
  }
}

/** The c-bet spot conditions, checked from the view's records independently of the bluff module. */
function isCbetSpot(view: PlayerView): boolean {
  const raises = view.actions.filter((a) => a.street === 'preflop' && a.type === 'raise');
  return (
    raises.length > 0 &&
    raises[raises.length - 1]?.seat === view.seat &&
    !view.actions.some((a) => a.street === 'flop' && a.type === 'bet') &&
    classifyCombo(view.holeCards, view.board) === 'air' &&
    view.players.filter((p) => p.seat !== view.seat && !p.folded).length <= 2
  );
}

describe('TASK-16.3 TAG continuation-bet bluff', () => {
  it('AC#1 TAG bets the flop with Air when it made the last preflop raise and the fold share covers the break-even rate', () => {
    expect(PROBABILITY).toBeGreaterThan(0);
    const view = headsUp();
    expect(classifyCombo(view.holeCards, view.board)).toBe('air');
    expect(view.actions.reduce((sum, a) => sum + a.added, 0)).toBe(20);
    expect(view.players.filter((p) => p.seat !== 2 && !p.folded).map((p) => p.seat)).toEqual([4]);
    const range = rangeOf(100, 17);
    expect(range.filter((c) => classOf(c) === 'air')).toHaveLength(17);
    withRanges([[4, range]], () => {
      expect(valueMove(view, 5)).toEqual({ seat: 2, type: 'check' });
      const bet: Action = { seat: 2, type: 'bet', amount: 4 };
      expect(view.legalActions).toContainEqual(bet);
      expect(tag(view, BELOW)).toEqual(bet);
      expect(breakEvenFoldRate(view, bet)).toBeCloseTo(1 / 6, 12);
      expect(foldChance(view)).toBeCloseTo(0.17, 12);
      expect(tag(view, ABOVE)).toEqual({ seat: 2, type: 'check' });
    });
  });

  it('AC#2 a TAG that only called or was re-raised preflop makes no c-bet bluff', () => {
    expect(madeLastPreflopRaise(headsUp())).toBe(true);
    const called = viewAfter(2, 'Kc 9d', '4r8 5f 6f 1f 2c6 3f');
    const reRaised = viewAfter(2, 'Kc 9d', '4c4 5f 6f 1f 2r8 3f 4r12 2c4');
    for (const view of [called, reRaised]) {
      expect(madeLastPreflopRaise(view)).toBe(false);
      expect(classifyCombo(view.holeCards, view.board)).toBe('air');
      expect(view.legalActions.some((a) => a.type === 'bet')).toBe(true);
      withRanges([[4, rangeOf(10, 10)]], () => {
        expect(foldChance(view)).toBe(1);
        const value = valueMove(view, 5);
        expect(value).toEqual({ seat: 2, type: 'check' });
        for (const seed of SEEDS) expect(tag(view, seed), `seed ${seed}`).toEqual(value);
      });
    }
  });

  it('AC#3 after an opponent bets the flop TAG plays its value move', () => {
    const bbLeads = viewAfter(1, 'Kc 9d', '4f 5f 6f 1r8 2f 3c4 3b4');
    const checkThenBet = viewAfter(2, 'Kc 9d', `${HEADS_UP} 2x 4b4`);
    for (const [view, opponent] of [
      [bbLeads, 3],
      [checkThenBet, 4],
    ] as const) {
      expect(madeLastPreflopRaise(view)).toBe(true);
      expect(classifyCombo(view.holeCards, view.board)).toBe('air');
      withRanges([[opponent, rangeOf(10, 10)]], () => {
        for (const pct of [5, 50]) {
          const value = valueMove(view, pct);
          expect(['fold', 'call']).toContain(value.type);
          for (const seed of SEEDS) {
            expect(tag(view, seed, pct), `seat ${view.seat} seed ${seed}`).toEqual(value);
          }
        }
      });
    }
  });

  it('AC#4 Draw and Pair hands whose value decision is check are not c-bet bluffed', () => {
    for (const [hole, cls] of [
      ['Qh 9h', 'draw'],
      ['5c 4d', 'draw'],
      ['Kc 7d', 'pair'],
    ] as const) {
      const view = headsUp(hole);
      expect(classifyCombo(view.holeCards, view.board), hole).toBe(cls);
      withRanges([[4, rangeOf(10, 10)]], () => {
        expect(foldChance(view)).toBe(1);
        expect(valueMove(view, 5), hole).toEqual({ seat: 2, type: 'check' });
        expect(tag(view, BELOW), hole).toEqual({ seat: 2, type: 'check' });
      });
    }
  });

  it('AC#5 fold share 0.16 against a break-even rate of 1/6 checks', () => {
    const view = headsUp();
    withRanges([[4, rangeOf(100, 16)]], () => {
      expect(foldChance(view)).toBeCloseTo(0.16, 12);
      expect(breakEvenFoldRate(view, { seat: 2, type: 'bet', amount: 4 })).toBeCloseTo(1 / 6, 12);
      expect(tag(view, BELOW)).toEqual({ seat: 2, type: 'check' });
    });
  });

  it("AC#6 an opponent's flop fold share is the Air share of its narrowed range", () => {
    const range = [
      ...pool('strong', 15),
      ...pool('pair', 40),
      ...pool('draw', 25),
      ...pool('air', 20),
    ];
    expect(range).toHaveLength(100);
    const counts = new Map<StrengthClass, number>();
    for (const c of range) counts.set(classOf(c), (counts.get(classOf(c)) ?? 0) + 1);
    expect(Object.fromEntries(counts)).toEqual({ strong: 15, pair: 40, draw: 25, air: 20 });
    expect(foldShare(range, BOARD_CARDS)).toBeCloseTo(0.2, 12);

    const view = headsUp();
    withRanges([[4, range]], () => expect(foldChance(view)).toBeCloseTo(0.2, 12));

    for (const unmocked of [view, viewAfter(2, 'Kc 9d', TWO_LIVE)]) {
      const ranges = estimateOpponentRanges(unmocked);
      const dead = [...unmocked.holeCards, ...unmocked.board];
      for (const r of ranges) {
        expect(r.combos.length).toBeLessThan(unseenCombos(dead).length);
      }
      const product = ranges.reduce((p, r) => p * foldShare(r.combos, unmocked.board), 1);
      expect(foldChance(unmocked)).toBe(product);
    }
  });

  it('AC#7 three live opponents never get a c-bet bluff and two get one when the product of fold shares covers break-even', () => {
    const three = viewAfter(2, 'Kc 9d', THREE_LIVE);
    expect(three.players.filter((p) => p.seat !== 2 && !p.folded)).toHaveLength(3);
    withRanges(
      [
        [4, rangeOf(10, 10)],
        [5, rangeOf(10, 10)],
        [6, rangeOf(10, 10)],
      ],
      () => {
        expect(foldChance(three)).toBe(1);
        const value = valueMove(three, 5);
        for (const seed of [BELOW, ...SEEDS])
          expect(tag(three, seed), `seed ${seed}`).toEqual(value);
      },
    );

    const two = viewAfter(2, 'Kc 9d', TWO_LIVE);
    expect(two.actions.reduce((sum, a) => sum + a.added, 0)).toBe(28);
    const bet: Action = { seat: 2, type: 'bet', amount: 4 };
    expect(breakEvenFoldRate(two, bet)).toBeCloseTo(0.125, 12);
    withRanges(
      [
        [4, rangeOf(10, 5)],
        [5, rangeOf(10, 4)],
      ],
      () => {
        expect(foldChance(two)).toBeCloseTo(0.2, 12);
        expect(valueMove(two, 5)).toEqual({ seat: 2, type: 'check' });
        expect(tag(two, BELOW)).toEqual(bet);
      },
    );
    withRanges(
      [
        [4, rangeOf(10, 5)],
        [5, rangeOf(10, 2)],
      ],
      () => {
        expect(foldChance(two)).toBeCloseTo(0.1, 12);
        expect(tag(two, BELOW)).toEqual({ seat: 2, type: 'check' });
      },
    );
  });

  it('AC#8 tag.json holds the c-bet probability with a justification and a copy without one is rejected', () => {
    const rule = TAG_STYLE.bluffs.get('continuation-bet');
    expect(rule).toBeDefined();
    expect(rule?.probability).toBeGreaterThan(0);
    expect(rule?.probability).toBeLessThanOrEqual(1);
    expect((rule?.justification.match(/\p{L}+/gu) ?? []).length).toBeGreaterThanOrEqual(10);

    const copy = structuredClone(tagStyle) as {
      bluffs: { rule: string; justification?: string }[];
    };
    for (const b of copy.bluffs) if (b.rule === 'continuation-bet') delete b.justification;
    let problems: readonly string[] = [];
    try {
      parseStyle(copy, 'tag.json');
    } catch (error) {
      expect(error).toBeInstanceOf(StyleValidationError);
      problems = (error as StyleValidationError).problems;
    }
    expect(problems).toEqual([
      'tag.json: style TAG bluff rule continuation-bet has no justification (at least 10 words)',
    ]);
    // TASK-16.8: the Maniac now has the continuation-bet rule (REQ-111.3); Rock and Calling station still have none.
    // TASK-16.9: the Rock now authors a continuation-bet rule with probability 0 (REQ-111.2).
    // TASK-16.14: the Calling station now authors a continuation-bet rule with probability 0 (REQ-111.5).
    expect(CALLING_STATION_STYLE.bluffs.get('continuation-bet')?.probability).toBe(0);
    expect(ROCK_STYLE.bluffs.get('continuation-bet')?.probability).toBe(0);
    expect(MANIAC_STYLE.bluffs.has('continuation-bet')).toBe(true);
  });

  it('REQ-110.5 in a playtest every c-bet bluff is a flop check turned into the legal bet in a c-bet spot', () => {
    let hand = 1;
    let flops = 0;
    let valueAggression = 0;
    let bluffs = 0;
    runPlaytest(
      { hands: 300, seed: 42, size: 6 },
      () => {
        hand++;
      },
      {
        onAction: (step) => {
          if (step.before.street === 'flop') {
            const view = playerView(step.before, step.action.seat);
            const seed = botDecisionSeed(handReplayCode(42, hand), view);
            expect(step.action, `hand ${hand}`).toEqual(
              decideTag(view, { random: botRandom(seed) }),
            );
            flops++;
            const advice = recommend(view, { ...BOT_ADVICE, equity: BOT_EQUITY }).move;
            if (advice.type === 'bet' || advice.type === 'raise') {
              valueAggression++;
              expect(step.action, `hand ${hand}`).toEqual(advice);
              // TASK-16.4: a flop semi-bluff (independent oracle) is not a c-bet; every other change must be one.
            } else if (
              JSON.stringify(step.action) !==
              JSON.stringify(expectedSemiBluffMove(view, advice, seed))
            ) {
              expect(advice.type, `hand ${hand}`).toBe('check');
              expect(step.action).toEqual(view.legalActions.find((a) => a.type === 'bet'));
              expect(isCbetSpot(view), `hand ${hand}`).toBe(true);
              bluffs++;
            }
          }
          return checkStep(step);
        },
      },
    );
    expect(flops).toBeGreaterThan(100);
    expect(valueAggression).toBeGreaterThan(0);
    expect(bluffs).toBeGreaterThan(0);
  });

  it('REQ-110.11 the playtest records each c-bet bluff with its audit fields', () => {
    const records: BetRecord[] = [];
    const summary = runPlaytest({ hands: 1000, seed: 42, size: 6, lineUp: 'Mixed' }, undefined, {
      onBet: (record) => records.push(record),
      onAction: checkStep,
    });
    expect(summary.violations).toBe(0);
    const record = records.find((r) => r.hand === 790 && r.actionNumber === 9);
    expect(record).toMatchObject({
      seat: 6,
      style: 'TAG',
      street: 'flop',
      action: { seat: 6, type: 'bet', amount: 4 },
      reason: 'continuation-bet bluff',
      handClass: 'air',
      liveOpponents: 2,
      betsOnStreet: 0,
      checkedThisStreet: false,
      valueDecision: 'check',
    });
    expect(record?.breakEvenFoldRate).toBeCloseTo(4 / 54, 9);
    expect(record?.foldChance as number).toBeGreaterThanOrEqual(
      record?.breakEvenFoldRate as number,
    );

    const cbets = records.filter((r) => r.reason === 'continuation-bet bluff');
    expect(cbets.length).toBeGreaterThan(0);
    for (const r of cbets) {
      expect(r).toMatchObject({
        street: 'flop',
        handClass: 'air',
        valueDecision: 'check',
        betsOnStreet: 0,
      });
      expect(r.liveOpponents).toBeLessThanOrEqual(2);
    }
  });
});
