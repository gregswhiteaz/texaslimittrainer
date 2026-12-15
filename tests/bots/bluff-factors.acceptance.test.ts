// TASK-16.5: scare cards and acting last raise TAG's bluff probabilities.
import { describe, expect, it, vi } from 'vitest';
import type { EquityInput, EquityResult, HoleCards } from '../../src/advice/equity';
import { classifyCombo, unseenCombos, type StrengthClass } from '../../src/advice/ranges';
import { recommend } from '../../src/advice/recommend';
import {
  bluffProbability,
  bluffTrace,
  foldChance,
  isScareCard,
  type StyleDecision,
} from '../../src/bots/bluff';
import { CALLING_STATION_STYLE } from '../../src/bots/calling-station';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { ROCK_STYLE } from '../../src/bots/rock';
import { parseStyle, StyleValidationError, type BotStyleData } from '../../src/bots/style';
import { BOT_ADVICE, decideTagTraced, TAG_STYLE } from '../../src/bots/tag';
import { botRandom } from '../../src/engine/bot-random';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { expectedActsLast, expectedScareCard } from '../support/bluff-factor-oracle';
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
const TYPES = { f: 'fold', x: 'check', c: 'call', b: 'bet', r: 'raise' } as const;

/** Button 1: seat s's hole cards sit at deck (s - 2) mod 6 and +6; flop 13-15, turn 17, river 19. */
function spotDeck(seat: number, hole: string, board: string): Card[] {
  const first = (seat + 4) % 6;
  const positions = [first, first + 6, 13, 14, 15, 17, 19];
  const fixed = new Map(parseCards(`${hole} ${board}`).map((card, i) => [positions[i], card]));
  const used = new Set(fixed.values());
  const filler = ALL_CARDS.filter((card) => !used.has(card));
  return Array.from({ length: 52 }, (_, i) => fixed.get(i) ?? (filler.shift() as Card));
}

/** `seat`'s view on `street` after `line` (tokens of seat, f/x/c/b/r and amount, e.g. "2r8") over `board`. */
function viewAfter(
  seat: number,
  hole: string,
  board: string,
  line: string,
  street: PlayerView['street'],
): PlayerView {
  let state = createHand({
    stakes: STAKES_4_8,
    seats: Array.from({ length: 6 }, (_, i) => ({ seat: (i + 1) as SeatNumber, stack: 160 })),
    button: 1,
    deck: spotDeck(seat, hole, board),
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

/** UTG limps, TAG (SB, seat 2) raises to 8, BB folds, UTG calls: pot 20; seat 4 acts after TAG postflop. */
const SB_HEADS_UP = '4c4 5f 6f 1f 2r8 3f 4c4';
/** TAG on the button (seat 1) raises, BB calls: TAG acts last postflop. */
const BUTTON_HEADS_UP = '4f 5f 6f 1r8 2f 3c4';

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

function withRanges<T>(ranges: [number, HoleCards[]][], run: () => T): T {
  mock.ranges.clear();
  for (const [seat, range] of ranges) mock.ranges.set(seat, range);
  try {
    return run();
  } finally {
    mock.ranges.clear();
  }
}

const rule = (name: 'river-bluff' | 'continuation-bet' | 'semi-bluff'): number =>
  TAG_STYLE.bluffs.get(name)?.probability ?? Number.NaN;
const SEMI = rule('semi-bluff');
const CBET = rule('continuation-bet');
const SCARE = TAG_STYLE.bluffFactors.get('scare-card')?.multiplier ?? Number.NaN;
const LAST = TAG_STYLE.bluffFactors.get('acting-last')?.multiplier ?? Number.NaN;

const SEEDS = Array.from({ length: 400 }, (_, i) => i);
const first = (seed: number): number => botRandom(seed).nextUint32();

const valueMove = (view: PlayerView, pct: number): Action =>
  recommend(view, { ...BOT_ADVICE, equity: fixed(pct) }).move;
const tagDecision =
  (view: PlayerView, pct: number) =>
  (seed: number): StyleDecision =>
    decideTagTraced(view, { equity: fixed(pct), random: botRandom(seed) });
const styleDecision =
  (view: PlayerView, pct: number, style: BotStyleData) =>
  (seed: number): StyleDecision =>
    bluffTrace(view, valueMove(view, pct), style, botRandom(seed));

/** tag.json with its multipliers and probabilities replaced, parsed. */
function tagWith(
  factors: { scare?: number; last?: number },
  probabilities: Partial<Record<string, number>> = {},
): BotStyleData {
  const copy = structuredClone(tagStyle);
  for (const f of copy.bluffFactors) {
    if (f.factor === 'scare-card' && factors.scare !== undefined) f.multiplier = factors.scare;
    if (f.factor === 'acting-last' && factors.last !== undefined) f.multiplier = factors.last;
  }
  for (const b of copy.bluffs) b.probability = probabilities[b.rule] ?? b.probability;
  return parseStyle(copy, 'tag.json');
}

/** For every seed the decision is `bluff` iff the first draw is below q × 2^32, else `value`; when q > plain, some
 *  seed's draw lies in [plain, q) × 2^32 so the factor is exercised. */
function expectBluffIff(
  decide: (seed: number) => StyleDecision,
  q: number,
  plain: number,
  bluff: Action,
  value: Action,
): void {
  for (const seed of SEEDS) {
    const decision = decide(seed);
    const fires = first(seed) < q * 2 ** 32;
    expect(decision.action, `seed ${seed}`).toEqual(fires ? bluff : value);
    expect(decision.bluff !== null, `seed ${seed}`).toBe(fires);
  }
  if (q > plain) {
    expect(
      SEEDS.some((s) => first(s) >= plain * 2 ** 32 && first(s) < q * 2 ** 32),
      `a seed in [${plain}, ${q})`,
    ).toBe(true);
  }
}

const scare = (board: string): boolean => {
  const cards = parseCards(board);
  const answer = isScareCard(cards);
  expect(expectedScareCard(cards), board).toBe(answer);
  return answer;
};

/** TAG seat 2 (SB) with an open-ender on 2h 7h Qc + `turn`, first to act on the turn with seat 4 live after it. */
const turnSemiBluff = (turn: string): PlayerView =>
  viewAfter(2, 'Jc Td', `2h 7h Qc ${turn}`, `${SB_HEADS_UP} 2x 4x`, 'turn');

describe('TASK-16.5 bluff factors', () => {
  it('AC#1 a turn that makes three hearts multiplies the semi-bluff probability by the scare-card factor', () => {
    const view = turnSemiBluff('9h');
    expect(classifyCombo(view.holeCards, view.board)).toBe('draw');
    expect(isScareCard(view.board)).toBe(true);
    expect(expectedScareCard(view.board)).toBe(true);
    expect(expectedActsLast(view)).toBe(false);
    const check: Action = { seat: 2, type: 'check' };
    const bet: Action = { seat: 2, type: 'bet', amount: 8 };
    expect(valueMove(view, 5)).toEqual(check);
    expect(SCARE).toBeGreaterThan(1);
    expectBluffIff(tagDecision(view, 5), Math.min(1, SEMI * SCARE), SEMI, bet, check);
    expectBluffIff(styleDecision(view, 5, tagWith({ scare: 2 })), 0.6, SEMI, bet, check);
  });

  it('AC#1 a non-scare turn leaves the semi-bluff probability unchanged', () => {
    const view = turnSemiBluff('9d');
    expect(classifyCombo(view.holeCards, view.board)).toBe('draw');
    expect(isScareCard(view.board)).toBe(false);
    expect(expectedScareCard(view.board)).toBe(false);
    expect(expectedActsLast(view)).toBe(false);
    const check: Action = { seat: 2, type: 'check' };
    expect(valueMove(view, 5)).toEqual(check);
    expectBluffIff(tagDecision(view, 5), SEMI, SEMI, { seat: 2, type: 'bet', amount: 8 }, check);
  });

  it('AC#2 a turn making four ranks within five is a scare card', () => {
    expect(scare('5c 7d 8h 9s')).toBe(true);
    expect(scare('5c 7d 8h 6s')).toBe(true);
    expect(scare('5c 7d 8h 8s')).toBe(false);
    expect(scare('Ac 2d 9h 3s 4c')).toBe(true);
  });

  it('AC#2 an ace or king higher than every earlier card is a scare card and a king on an ace board is not', () => {
    expect(scare('Qc 8d 3h Ah')).toBe(true);
    expect(scare('Qc 8d 3h Kd')).toBe(true);
    expect(scare('Ac 8d 3h Kd')).toBe(false);
    expect(scare('Kc 8d 3h Kd')).toBe(false);
    expect(scare('Qc 8d 3h 2s As')).toBe(true);
    expect(scare('Qc 8d 3h As Kd')).toBe(false);
  });

  it('AC#2 a third card of a suit is a scare card and an off-suit card is not', () => {
    expect(scare('2h 7h 3c 9h')).toBe(true);
    expect(scare('2h 7h 3c 9h Jh')).toBe(true);
    expect(scare('2h 7h 3c 9d')).toBe(false);
    expect(scare('2h 7h 9h 3c')).toBe(false);
  });

  it('AC#3 no scare-card factor is applied on the flop', () => {
    for (const flop of [
      '5c 7d 8h',
      'Qc 8d 3h',
      'Ac 8d 3h',
      'Kc 8d 3h',
      'Ac 2d 9h',
      '2h 7h 3c',
      '2h 7h 9h',
      'Ac Kd Qh',
    ]) {
      expect(scare(flop), flop).toBe(false);
    }
    const view = viewAfter(2, 'Kc 4d', '2h 7h 9h', SB_HEADS_UP, 'flop');
    expect(classifyCombo(view.holeCards, view.board)).toBe('air');
    expect(expectedActsLast(view)).toBe(false);
    const check: Action = { seat: 2, type: 'check' };
    expect(valueMove(view, 5)).toEqual(check);
    withRanges([[4, pool(view, ['air'], 20)]], () => {
      expect(foldChance(view)).toBe(1);
      const style = tagWith({ scare: 5 });
      expect(bluffProbability(view, CBET, style)).toBe(CBET);
      expectBluffIff(
        styleDecision(view, 5, style),
        CBET,
        CBET,
        { seat: 2, type: 'bet', amount: 4 },
        check,
      );
    });
  });

  it('AC#4 a c-bet checked to with no live player after TAG uses the acting-last factor', () => {
    const view = viewAfter(1, '9c 8d', '2h 7s Qc', `${BUTTON_HEADS_UP} 3x`, 'flop');
    expect(classifyCombo(view.holeCards, view.board)).toBe('air');
    expect(expectedActsLast(view)).toBe(true);
    expect(expectedScareCard(view.board)).toBe(false);
    const check: Action = { seat: 1, type: 'check' };
    const bet: Action = { seat: 1, type: 'bet', amount: 4 };
    expect(valueMove(view, 5)).toEqual(check);
    expect(LAST).toBeGreaterThan(1);
    withRanges([[3, pool(view, ['air'], 20)]], () => {
      expect(foldChance(view)).toBe(1);
      expectBluffIff(tagDecision(view, 5), Math.min(1, CBET * LAST), CBET, bet, check);
      expectBluffIff(styleDecision(view, 5, tagWith({ last: 1.5 })), 0.9, CBET, bet, check);
    });
  });

  it('AC#4 a c-bet with one live player after TAG has no acting-last factor', () => {
    const view = viewAfter(2, 'Kc 9d', '2h 7s Qc', SB_HEADS_UP, 'flop');
    expect(classifyCombo(view.holeCards, view.board)).toBe('air');
    expect(expectedActsLast(view)).toBe(false);
    const check: Action = { seat: 2, type: 'check' };
    expect(valueMove(view, 5)).toEqual(check);
    withRanges([[4, pool(view, ['air'], 20)]], () => {
      expect(foldChance(view)).toBe(1);
      expectBluffIff(tagDecision(view, 5), CBET, CBET, { seat: 2, type: 'bet', amount: 4 }, check);
    });
  });

  it('AC#5 a turn semi-bluff bet with the only later player folded uses the acting-last factor', () => {
    const view = viewAfter(
      6,
      'Ah 5h',
      '2h 7h Qc 3d',
      '4c4 5f 6c4 1c4 2f 3x 3x 4b4 6c4 1f 3c4 3x 4x',
      'turn',
    );
    expect(classifyCombo(view.holeCards, view.board)).toBe('draw');
    expect(view.players.find((p) => p.seat === 1)?.folded).toBe(true);
    expect(view.players.filter((p) => p.seat !== 6 && !p.folded).map((p) => p.seat)).toEqual([
      3, 4,
    ]);
    expect(expectedActsLast(view)).toBe(true);
    expect(expectedScareCard(view.board)).toBe(false);
    expect(isScareCard(view.board)).toBe(false);
    const check: Action = { seat: 6, type: 'check' };
    expect(valueMove(view, 5)).toEqual(check);
    expectBluffIff(
      tagDecision(view, 5),
      Math.min(1, SEMI * LAST),
      SEMI,
      { seat: 6, type: 'bet', amount: 8 },
      check,
    );
  });

  it('AC#6 a flop semi-bluff raise uses the acting-last factor only when no live player is after TAG', () => {
    const last = viewAfter(1, 'Ah 5h', '2h 7h Qc', `${BUTTON_HEADS_UP} 3b4`, 'flop');
    const notLast = viewAfter(4, 'Ah 5h', '2h 7h Qc', '4r8 5f 6c8 1f 2f 3c4 3b4', 'flop');
    expect(expectedActsLast(last)).toBe(true);
    expect(expectedActsLast(notLast)).toBe(false);
    for (const [view, q] of [
      [last, Math.min(1, SEMI * LAST)],
      [notLast, SEMI],
    ] as const) {
      expect(classifyCombo(view.holeCards, view.board)).toBe('draw');
      const raise: Action = { seat: view.seat, type: 'raise', amount: 8 };
      expect(view.legalActions).toContainEqual(raise);
      for (const [pct, value] of [
        [5, { seat: view.seat, type: 'fold' }],
        [30, { seat: view.seat, type: 'call', amount: 4 }],
      ] as const) {
        expect(valueMove(view, pct), `seat ${view.seat} ${pct}%`).toEqual(value);
        expectBluffIff(tagDecision(view, pct), q, SEMI, raise, value);
      }
    }
  });

  it('AC#7 both factors multiply to 0.9 and 0.4 is capped at 1', () => {
    const view = viewAfter(
      1,
      '9c 8d',
      '2h 7s Qc 3d As',
      `${BUTTON_HEADS_UP} 3x 1x 3x 1x 3x`,
      'river',
    );
    expect(classifyCombo(view.holeCards, view.board)).toBe('air');
    expect(expectedActsLast(view)).toBe(true);
    expect(expectedScareCard(view.board)).toBe(true);
    const check: Action = { seat: 1, type: 'check' };
    const bet: Action = { seat: 1, type: 'bet', amount: 8 };
    expect(valueMove(view, 5)).toEqual(check);
    withRanges([[3, pool(view, ['air'], 20)]], () => {
      expect(foldChance(view)).toBe(1);
      const style = tagWith({ scare: 1.5, last: 2 }, { 'river-bluff': 0.3 });
      expect(bluffProbability(view, 0.3, style)).toBeCloseTo(0.9, 12);
      expectBluffIff(styleDecision(view, 5, style), 0.9, 0.3, bet, check);

      const capped = tagWith({ scare: 1.5, last: 2 }, { 'river-bluff': 0.4 });
      expect(bluffProbability(view, 0.4, capped)).toBe(1);
      let high = 0;
      while (first(high) < 0.999 * 2 ** 32) high++;
      for (const seed of [...SEEDS, high]) {
        const decision = styleDecision(view, 5, capped)(seed);
        expect(decision.action, `seed ${seed}`).toEqual(bet);
        expect(decision.bluff?.reason, `seed ${seed}`).toBe('river bluff');
      }
    });
  });

  it('AC#8 tag.json holds both factors with justifications and rejects a missing justification or a factor below 1', () => {
    expect([...TAG_STYLE.bluffFactors.keys()].sort()).toEqual(['acting-last', 'scare-card']);
    for (const [name, spec] of TAG_STYLE.bluffFactors) {
      expect(spec.multiplier, name).toBeGreaterThanOrEqual(1);
      expect((spec.justification.match(/\p{L}+/gu) ?? []).length, name).toBeGreaterThanOrEqual(10);
    }

    const problemsOf = (edit: (copy: typeof tagStyle) => void): readonly string[] => {
      const copy = structuredClone(tagStyle);
      edit(copy);
      try {
        parseStyle(copy, 'tag.json');
      } catch (error) {
        expect(error).toBeInstanceOf(StyleValidationError);
        return (error as StyleValidationError).problems;
      }
      return [];
    };
    expect(
      problemsOf((copy) => {
        for (const f of copy.bluffFactors) {
          if (f.factor === 'scare-card') delete (f as { justification?: string }).justification;
        }
      }),
    ).toEqual([
      'tag.json: style TAG bluff factor scare-card has no justification (at least 10 words)',
    ]);
    expect(
      problemsOf((copy) => {
        for (const f of copy.bluffFactors) if (f.factor === 'acting-last') f.multiplier = 0.9;
      }),
    ).toEqual([
      'tag.json: style TAG bluff factor acting-last has an invalid multiplier (a number of at least 1)',
    ]);
    expect(tagWith({ scare: 1, last: 1 }).bluffFactors.get('acting-last')?.multiplier).toBe(1);
    // TASK-16.8: the Maniac now has both factors (REQ-110.7); Rock and Calling station still have none.
    // TASK-16.9: the Rock now has both factors (REQ-110.7).
    for (const style of [CALLING_STATION_STYLE]) {
      expect(style.bluffFactors.size, style.style).toBe(0);
    }
    expect(ROCK_STYLE.bluffFactors.size).toBe(2);
    expect(MANIAC_STYLE.bluffFactors.size).toBe(2);
  });
});
