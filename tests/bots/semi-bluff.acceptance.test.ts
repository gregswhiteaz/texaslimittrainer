// TASK-16.4: TAG semi-bluffs its draws on the flop and turn.
import { describe, expect, it, vi } from 'vitest';
import type { EquityInput, EquityResult, HoleCards } from '../../src/advice/equity';
import { classifyCombo, unseenCombos, type StrengthClass } from '../../src/advice/ranges';
import { recommend } from '../../src/advice/recommend';
import { checkedThisStreet, foldChance, type StyleDecision } from '../../src/bots/bluff';
import { CALLING_STATION_STYLE } from '../../src/bots/calling-station';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { ROCK_STYLE } from '../../src/bots/rock';
import { parseStyle, StyleValidationError } from '../../src/bots/style';
import { BOT_ADVICE, BOT_EQUITY, decideTag, decideTagTraced, TAG_STYLE } from '../../src/bots/tag';
import { botDecisionSeed, botRandom } from '../../src/engine/bot-random';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { checkStep } from '../../src/engine/invariants';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import type { BetRecord } from '../../src/playtest/bet-record';
import { handReplayCode, runPlaytest } from '../../src/playtest/runner';
import { expectedFlopMove } from '../support/cbet-oracle';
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
const BOARD = '2h 7h 3c Kd Js';
const TYPES = { f: 'fold', x: 'check', c: 'call', b: 'bet', r: 'raise' } as const;

/** Button 1: seat s's hole cards sit at deck (s - 2) mod 6 and +6; flop 13-15, turn 17, river 19. */
function spotDeck(seat: number, hole: string): Card[] {
  const first = (seat + 4) % 6;
  const positions = [first, first + 6, 13, 14, 15, 17, 19];
  const fixed = new Map(parseCards(`${hole} ${BOARD}`).map((card, i) => [positions[i], card]));
  const used = new Set(fixed.values());
  const filler = ALL_CARDS.filter((card) => !used.has(card));
  return Array.from({ length: 52 }, (_, i) => fixed.get(i) ?? (filler.shift() as Card));
}

/** `seat`'s view on `street` after `line`: tokens of seat, f/x/c/b/r and amount, e.g. "2r8" (raise to 8). */
function viewAfter(
  seat: number,
  hole: string,
  line: string,
  street: PlayerView['street'],
): PlayerView {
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
  expect(view.street).toBe(street);
  expect(view.toAct).toBe(seat);
  return view;
}

/** UTG limps, TAG (SB, seat 2) raises to 8, BB folds, UTG calls: pot 20. */
const HEADS_UP = '4c4 5f 6f 1f 2r8 3f 4c4';
const TWO_LIVE = '4c4 5c4 6f 1f 2r8 3f 4c4 5c4';
const THREE_LIVE = '4c4 5c4 6c4 1f 2r8 3f 4c4 5c4 6c4';
/** TAG on the button (seat 1) raised, BB called; flop checked through, BB bets the turn: pot 26. */
const TURN_ONE_BET = '4f 5f 6f 1r8 2f 3c4 3x 1x 3b8';
/** As above with UTG in; on the turn BB bets and UTG raises. */
const TURN_TWO_BETS = '4c4 5f 6f 1r8 2f 3c4 4c4 3x 4x 1x 3b8 4r16';

/** Every equity run returns `pct` percent for the hero. */
const fixed =
  (pct: number) =>
  (input: EquityInput): EquityResult => ({
    hero: { win: pct / 100, tie: 0, equity: pct / 100 },
    opponents: input.opponents.map(() => ({ win: 0, tie: 0, equity: 0 })),
    method: 'exact',
    trials: 1,
  });

/** The first `n` combos unseen in `view` of each class in `classes`. */
function pool(view: PlayerView, classes: readonly StrengthClass[], n: number): HoleCards[] {
  const found = unseenCombos([...view.holeCards, ...view.board]).filter((c) =>
    classes.includes(classifyCombo(c, view.board)),
  );
  expect(found.length).toBeGreaterThanOrEqual(n);
  return found.slice(0, n);
}

const PROBABILITY = TAG_STYLE.bluffs.get('semi-bluff')?.probability ?? Number.NaN;
const firstSeed = (test: (u: number) => boolean): number => {
  for (let seed = 0; ; seed++) if (test(botRandom(seed).nextUint32())) return seed;
};
const BELOW = firstSeed((u) => u < PROBABILITY * 2 ** 32);
const ABOVE = firstSeed((u) => u >= PROBABILITY * 2 ** 32);
const SEEDS = Array.from({ length: 20 }, (_, i) => i);

const valueMove = (view: PlayerView, pct: number): Action =>
  recommend(view, { ...BOT_ADVICE, equity: fixed(pct) }).move;
const traced = (view: PlayerView, seed: number, pct = 5): StyleDecision =>
  decideTagTraced(view, { equity: fixed(pct), random: botRandom(seed) });

function withRanges<T>(ranges: [number, HoleCards[]][], run: () => T): T {
  mock.ranges.clear();
  for (const [seat, range] of ranges) mock.ranges.set(seat, range);
  try {
    return run();
  } finally {
    mock.ranges.clear();
  }
}

const liveOpponents = (view: PlayerView): number =>
  view.players.filter((p) => p.seat !== view.seat && !p.folded).length;

/** The value move for every seed, never traced as a semi-bluff. */
function expectValueForEverySeed(view: PlayerView, pct: number, value: Action): void {
  for (const seed of [BELOW, ...SEEDS]) {
    const decision = traced(view, seed, pct);
    expect(decision.action, `seed ${seed}`).toEqual(value);
    expect(decision.bluff?.reason, `seed ${seed}`).not.toBe('semi-bluff');
  }
}

describe('TASK-16.4 TAG semi-bluff', () => {
  it('AC#1 TAG bets a flop flush draw when no one has bet and the roll is below the semi-bluff probability', () => {
    expect(PROBABILITY).toBeGreaterThan(0);
    const view = viewAfter(2, 'Qh 9h', HEADS_UP, 'flop');
    expect(classifyCombo(view.holeCards, view.board)).toBe('draw');
    expect(liveOpponents(view)).toBe(1);
    expect(view.actions.reduce((sum, a) => sum + a.added, 0)).toBe(20);
    expect(valueMove(view, 5)).toEqual({ seat: 2, type: 'check' });

    const below = traced(view, BELOW);
    expect(below.action).toEqual({ seat: 2, type: 'bet', amount: 4 });
    expect(below.value).toEqual({ seat: 2, type: 'check' });
    expect(below.bluff?.reason).toBe('semi-bluff');
    expect(below.bluff?.breakEvenFoldRate).toBeCloseTo(4 / 24, 12);
    expect(below.bluff !== null && 'foldChance' in below.bluff).toBe(false);

    const above = traced(view, ABOVE);
    expect(above.action).toEqual({ seat: 2, type: 'check' });
    expect(above.bluff).toBeNull();
  });

  it('AC#2 TAG raises a turn open-ender facing a single bet when its value decision is call or fold', () => {
    const view = viewAfter(1, '5c 4d', TURN_ONE_BET, 'turn');
    expect(classifyCombo(view.holeCards, view.board)).toBe('draw');
    expect(view.actions.reduce((sum, a) => sum + a.added, 0)).toBe(26);
    const raise: Action = { seat: 1, type: 'raise', amount: 16 };
    expect(view.legalActions).toContainEqual(raise);
    for (const [pct, value] of [
      [5, { seat: 1, type: 'fold' }],
      [30, { seat: 1, type: 'call', amount: 8 }],
    ] as const) {
      expect(valueMove(view, pct)).toEqual(value);
      const below = traced(view, BELOW, pct);
      expect(below.action, `${pct}%`).toEqual(raise);
      expect(below.bluff?.reason).toBe('semi-bluff');
      expect(below.bluff?.breakEvenFoldRate).toBeCloseTo(16 / 42, 12);
      expect(traced(view, ABOVE, pct).action, `${pct}%`).toEqual(value);
    }
  });

  it('AC#3 facing a bet and a raise the semi-bluff never applies', () => {
    const view = viewAfter(1, '5c 4d', TURN_TWO_BETS, 'turn');
    expect(classifyCombo(view.holeCards, view.board)).toBe('draw');
    expect(view.legalActions).toContainEqual({ seat: 1, type: 'raise', amount: 24 });
    for (const [pct, value] of [
      [5, { seat: 1, type: 'fold' }],
      [30, { seat: 1, type: 'call', amount: 16 }],
    ] as const) {
      expect(valueMove(view, pct)).toEqual(value);
      expectValueForEverySeed(view, pct, value);
    }
  });

  it('AC#4 Air on the turn and a Draw on the river are never semi-bluffed', () => {
    const air = viewAfter(2, 'Jc 8d', `${HEADS_UP} 2x 4x`, 'turn');
    expect(classifyCombo(air.holeCards, air.board)).toBe('air');
    expect(air.legalActions.some((a) => a.type === 'bet')).toBe(true);
    expect(valueMove(air, 5)).toEqual({ seat: 2, type: 'check' });
    expectValueForEverySeed(air, 5, { seat: 2, type: 'check' });

    const river = viewAfter(2, 'Qh 9h', `${HEADS_UP} 2x 4x 2x 4x`, 'river');
    expect(classifyCombo(river.holeCards, river.board)).toBe('draw');
    expect(river.legalActions.some((a) => a.type === 'bet')).toBe(true);
    withRanges([[4, pool(river, ['pair', 'strong'], 20)]], () => {
      expect(foldChance(river)).toBe(0);
      expect(valueMove(river, 5)).toEqual({ seat: 2, type: 'check' });
      expectValueForEverySeed(river, 5, { seat: 2, type: 'check' });
    });
  });

  it('AC#5 a semi-bluff needs no fold chance', () => {
    const flop = viewAfter(2, 'Qh 9h', HEADS_UP, 'flop');
    withRanges([[4, pool(flop, ['pair', 'strong'], 20)]], () => {
      expect(foldChance(flop)).toBe(0);
      expect(traced(flop, BELOW).action).toEqual({ seat: 2, type: 'bet', amount: 4 });
    });
    const turn = viewAfter(1, '5c 4d', TURN_ONE_BET, 'turn');
    withRanges([[3, pool(turn, ['pair', 'strong'], 20)]], () => {
      expect(foldChance(turn)).toBe(0);
      expect(traced(turn, BELOW).action).toEqual({ seat: 1, type: 'raise', amount: 16 });
    });
  });

  it('AC#6 after checking a street TAG never raises as a bluff and semi-bluffs again on the next street', () => {
    const facing = viewAfter(2, 'Qh 9h', `${HEADS_UP} 2x 4b4`, 'flop');
    expect(checkedThisStreet(facing)).toBe(true);
    expect(facing.legalActions).toContainEqual({ seat: 2, type: 'raise', amount: 8 });
    for (const [pct, value] of [
      [5, { seat: 2, type: 'fold' }],
      [30, { seat: 2, type: 'call', amount: 4 }],
    ] as const) {
      expect(valueMove(facing, pct)).toEqual(value);
      expectValueForEverySeed(facing, pct, value);
    }

    const turn = viewAfter(2, 'Qh 9h', `${HEADS_UP} 2x 4b4 2c4`, 'turn');
    expect(checkedThisStreet(turn)).toBe(false);
    expect(valueMove(turn, 5)).toEqual({ seat: 2, type: 'check' });
    const below = traced(turn, BELOW);
    expect(below.action).toEqual({ seat: 2, type: 'bet', amount: 8 });
    expect(below.bluff?.reason).toBe('semi-bluff');
    expect(below.bluff?.breakEvenFoldRate).toBeCloseTo(8 / 36, 12);
  });

  it('AC#7 three live opponents never get a semi-bluff', () => {
    const three = viewAfter(2, 'Qh 9h', THREE_LIVE, 'flop');
    expect(liveOpponents(three)).toBe(3);
    expect(valueMove(three, 5)).toEqual({ seat: 2, type: 'check' });
    expectValueForEverySeed(three, 5, { seat: 2, type: 'check' });

    const two = viewAfter(2, 'Qh 9h', TWO_LIVE, 'flop');
    expect(liveOpponents(two)).toBe(2);
    expect(valueMove(two, 5)).toEqual({ seat: 2, type: 'check' });
    expect(traced(two, BELOW).action).toEqual({ seat: 2, type: 'bet', amount: 4 });
  });

  it('AC#8 tag.json holds the semi-bluff probability with a justification and a copy without one is rejected', () => {
    const rule = TAG_STYLE.bluffs.get('semi-bluff');
    expect(rule).toBeDefined();
    expect(rule?.probability).toBeGreaterThan(0);
    expect(rule?.probability).toBeLessThanOrEqual(1);
    expect((rule?.justification.match(/\p{L}+/gu) ?? []).length).toBeGreaterThanOrEqual(10);

    const copy = structuredClone(tagStyle) as {
      bluffs: { rule: string; justification?: string }[];
    };
    for (const b of copy.bluffs) if (b.rule === 'semi-bluff') delete b.justification;
    let problems: readonly string[] = [];
    try {
      parseStyle(copy, 'tag.json');
    } catch (error) {
      expect(error).toBeInstanceOf(StyleValidationError);
      problems = (error as StyleValidationError).problems;
    }
    expect(problems).toEqual([
      'tag.json: style TAG bluff rule semi-bluff has no justification (at least 10 words)',
    ]);
    // TASK-16.8: the Maniac now has the semi-bluff rule (REQ-111.3); Rock and Calling station still have none.
    // TASK-16.9: the Rock now has the semi-bluff rule (REQ-111.2).
    // TASK-16.14: the Calling station now authors a semi-bluff rule with probability 0 (REQ-111.5).
    expect(CALLING_STATION_STYLE.bluffs.get('semi-bluff')?.probability).toBe(0);
    expect(ROCK_STYLE.bluffs.get('semi-bluff')?.probability).toBe(0.5);
    expect(MANIAC_STYLE.bluffs.has('semi-bluff')).toBe(true);
  });

  it('REQ-110.5 in a playtest every semi-bluff is a check, call or fold with a Draw turned into a bet or raise', () => {
    let hand = 1;
    let decisions = 0;
    let valueAggression = 0;
    let semiBluffs = 0;
    runPlaytest(
      { hands: 300, seed: 42, size: 6 },
      () => {
        hand++;
      },
      {
        onAction: (step) => {
          const street = step.before.street;
          if (street === 'flop' || street === 'turn') {
            const view = playerView(step.before, step.action.seat);
            const seed = botDecisionSeed(handReplayCode(42, hand), view);
            const where = `hand ${hand} seat ${view.seat}`;
            expect(step.action, where).toEqual(decideTag(view, { random: botRandom(seed) }));
            decisions++;
            const advice = recommend(view, { ...BOT_ADVICE, equity: BOT_EQUITY }).move;
            const expected = street === 'flop' ? expectedFlopMove(view, advice, seed) : advice;
            if (advice.type === 'bet' || advice.type === 'raise') {
              valueAggression++;
              expect(step.action, where).toEqual(advice);
            } else if (JSON.stringify(step.action) !== JSON.stringify(expected)) {
              const bets = view.actions.filter(
                (a) => a.street === street && (a.type === 'bet' || a.type === 'raise'),
              ).length;
              if (bets === 0) {
                expect(expected.type, where).toBe('check');
                expect(step.action, where).toEqual(view.legalActions.find((a) => a.type === 'bet'));
              } else {
                expect(bets, where).toBe(1);
                expect(['call', 'fold'], where).toContain(expected.type);
                expect(step.action, where).toEqual(
                  view.legalActions.find((a) => a.type === 'raise'),
                );
              }
              expect(classifyCombo(view.holeCards, view.board), where).toBe('draw');
              expect(liveOpponents(view), where).toBeLessThanOrEqual(2);
              expect(
                view.actions.some(
                  (a) => a.street === street && a.seat === view.seat && a.type === 'check',
                ),
                where,
              ).toBe(false);
              semiBluffs++;
            }
          }
          return checkStep(step);
        },
      },
    );
    expect(decisions).toBeGreaterThan(200);
    expect(valueAggression).toBeGreaterThan(0);
    expect(semiBluffs).toBeGreaterThan(0);
  });

  it('REQ-110.11 the playtest records each semi-bluff with its audit fields', () => {
    const records: BetRecord[] = [];
    const summary = runPlaytest({ hands: 1000, seed: 42, size: 6, lineUp: 'Mixed' }, undefined, {
      onBet: (record) => records.push(record),
      onAction: checkStep,
    });
    expect(summary.violations).toBe(0);
    const flop = records.find((r) => r.hand === 242 && r.actionNumber === 9);
    expect(flop).toMatchObject({
      seat: 2,
      style: 'TAG',
      street: 'flop',
      action: { seat: 2, type: 'raise', amount: 8 },
      reason: 'semi-bluff',
      handClass: 'draw',
      liveOpponents: 1,
      betsOnStreet: 1,
      checkedThisStreet: false,
      valueDecision: 'call',
      foldChance: null,
    });
    expect(flop?.breakEvenFoldRate).toBeCloseTo(4 / 19, 9);
    const turn = records.find((r) => r.hand === 242 && r.actionNumber === 13);
    expect(turn).toMatchObject({
      street: 'turn',
      action: { type: 'raise', amount: 16 },
      reason: 'semi-bluff',
      valueDecision: 'fold',
    });
    expect(turn?.breakEvenFoldRate).toBeCloseTo(8 / 37, 9);

    const semiBluffs = records.filter((r) => r.reason === 'semi-bluff');
    expect(semiBluffs.length).toBeGreaterThan(0);
    for (const r of semiBluffs) {
      expect(['flop', 'turn']).toContain(r.street);
      expect(r).toMatchObject({ handClass: 'draw', checkedThisStreet: false, foldChance: null });
      expect(r.liveOpponents).toBeLessThanOrEqual(2);
      if (r.action.type === 'bet') {
        expect(r).toMatchObject({ betsOnStreet: 0, valueDecision: 'check' });
      } else {
        expect(r.action.type).toBe('raise');
        expect(r.betsOnStreet).toBe(1);
        expect(['call', 'fold']).toContain(r.valueDecision);
      }
    }
  });
});
