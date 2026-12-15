// TASK-16.9: the Rock semi-bluffs only by betting.
import { describe, expect, it, vi } from 'vitest';
import type { EquityInput, EquityResult, HoleCards } from '../../src/advice/equity';
import { classifyCombo, unseenCombos, type StrengthClass } from '../../src/advice/ranges';
import {
  bluffProbability,
  checkedThisStreet,
  foldChance,
  maxBluffOpponents,
  semiBluffMayRaise,
  type StyleDecision,
} from '../../src/bots/bluff';
import { decideStyle, decideStyleTraced } from '../../src/bots/decide';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { decideRockTraced, ROCK_STYLE } from '../../src/bots/rock';
import { parseStyle, StyleValidationError, type BotStyleData } from '../../src/bots/style';
import { decideTagTraced, TAG_STYLE } from '../../src/bots/tag';
import { botRandom } from '../../src/engine/bot-random';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { handleAdviceRequest } from '../../src/table/advice-service';
import rock from '../../src/bots/styles/rock.json' with { type: 'json' };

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

/** UTG limps, the SB (seat 2) raises to 8, BB folds, UTG calls: pot 20. */
const HEADS_UP = '4c4 5f 6f 1f 2r8 3f 4c4';
const TWO_LIVE = '4c4 5c4 6f 1f 2r8 3f 4c4 5c4';
const THREE_LIVE = '4c4 5c4 6c4 1f 2r8 3f 4c4 5c4 6c4';
/** The button (seat 1) raised, BB called; BB bets the flop into it. */
const FLOP_ONE_BET = '4f 5f 6f 1r8 2f 3c4 3b4';
/** As above, the flop checked through and BB bets the turn. */
const TURN_ONE_BET = '4f 5f 6f 1r8 2f 3c4 3x 1x 3b8';
/** As above, checked through to the river, BB checks to the button. */
const RIVER_CHECKED = '4f 5f 6f 1r8 2f 3c4 3x 1x 3x 1x 3x';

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

function withRanges<T>(view: PlayerView, range: HoleCards[], run: () => T): T {
  mock.ranges.clear();
  for (const p of view.players)
    if (p.seat !== view.seat && !p.folded) mock.ranges.set(p.seat, range);
  try {
    return run();
  } finally {
    mock.ranges.clear();
  }
}

const firstSeed = (test: (u: number) => boolean): number => {
  for (let seed = 0; ; seed++) if (test(botRandom(seed).nextUint32())) return seed;
};
/** The style's semi-bluff (or other rule's) probability in `view`, factors applied. */
const chanceOf = (
  view: PlayerView,
  style: BotStyleData,
  rule: 'semi-bluff' | 'continuation-bet' | 'river-bluff' = 'semi-bluff',
): number => bluffProbability(view, style.bluffs.get(rule)?.probability ?? Number.NaN, style);
const below = (p: number): number => firstSeed((u) => u < p * 2 ** 32);
const above = (p: number): number => firstSeed((u) => u >= p * 2 ** 32);
const SEEDS = Array.from({ length: 20 }, (_, i) => i);
/** The seed in 0..9,999 whose first draw is the lowest. */
const LOWEST_SEED = SEEDS.concat(Array.from({ length: 9_980 }, (_, i) => i + 20)).reduce(
  (best, seed) => (botRandom(seed).nextUint32() < botRandom(best).nextUint32() ? seed : best),
  0,
);

const rockTraced = (view: PlayerView, seed: number, pct: number): StyleDecision =>
  decideRockTraced(view, { equity: fixed(pct), random: botRandom(seed) });
const legal = (view: PlayerView, type: Action['type']): Action => {
  const move = view.legalActions.find((a) => a.type === type);
  if (move === undefined) throw new Error(`no legal ${type}`);
  return move;
};
const liveOpponents = (view: PlayerView): number =>
  view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
const words = (text: string): number => (text.match(/\p{L}+/gu) ?? []).length;

const flushDrawFlop = (): PlayerView => viewAfter(2, 'Qh 9h', HEADS_UP, 'flop');
const flushDrawTurn = (): PlayerView => viewAfter(2, 'Qh 9h', `${HEADS_UP} 2x 4x`, 'turn');

describe('TASK-16.9 Rock semi-bluff', () => {
  it('AC#1 a Rock bets its flop flush draw when the roll is below its semi-bluff probability', () => {
    for (const view of [flushDrawFlop(), flushDrawTurn()]) {
      const street = view.street;
      expect(classifyCombo(view.holeCards, view.board), street).toBe('draw');
      expect(checkedThisStreet(view)).toBe(false);
      expect(view.actions.some((a) => a.street === street && a.type !== 'check')).toBe(false);
      const p = chanceOf(view, ROCK_STYLE);
      expect(p, street).toBeGreaterThanOrEqual(0.5);
      const bet = legal(view, 'bet');
      const check = legal(view, 'check');

      // The bots' own equity: the Rock's value move is the check.
      const real = decideStyleTraced(view, 'Rock', botRandom(below(p)));
      expect(real.value, street).toEqual(check);
      expect(real.action, street).toEqual(bet);
      expect(real.bluff?.reason).toBe('semi-bluff');
      const realAbove = decideStyleTraced(view, 'Rock', botRandom(above(p)));
      expect(realAbove).toStrictEqual({ action: check, value: check, bluff: null });

      // An equity stub that makes the value move a check.
      const stubbed = rockTraced(view, below(p), 5);
      expect(stubbed.value).toEqual(check);
      expect(stubbed.action).toEqual(bet);
      expect(stubbed.bluff?.reason).toBe('semi-bluff');
      expect(rockTraced(view, above(p), 5)).toStrictEqual({
        action: check,
        value: check,
        bluff: null,
      });
    }
    // Heads-up flop out of position, no scare card: exactly the authored probability.
    expect(chanceOf(flushDrawFlop(), ROCK_STYLE)).toBe(0.5);
  });

  it('AC#2 a Rock with a Draw facing one bet never raises as a bluff', () => {
    expect(semiBluffMayRaise(ROCK_STYLE)).toBe(false);
    expect(semiBluffMayRaise(TAG_STYLE)).toBe(true);
    expect(semiBluffMayRaise(MANIAC_STYLE)).toBe(true);
    const flop = viewAfter(1, '5c 4d', FLOP_ONE_BET, 'flop');
    const turn = viewAfter(1, '5c 4d', TURN_ONE_BET, 'turn');
    for (const view of [flop, turn]) {
      expect(classifyCombo(view.holeCards, view.board), view.street).toBe('draw');
      expect(checkedThisStreet(view)).toBe(false);
      expect(view.legalActions.some((a) => a.type === 'raise')).toBe(true);
      const call = legal(view, 'call');
      const seeds = [...SEEDS, below(chanceOf(view, ROCK_STYLE)), 0xffffffff];
      for (const pct of [30, 50]) {
        for (const seed of seeds) {
          const decision = rockTraced(view, seed, pct);
          expect(decision, `${view.street} ${pct}% seed ${seed}`).toStrictEqual({
            action: call,
            value: call,
            bluff: null,
          });
        }
      }
    }
    // The limit is the Rock's alone: TAG raises the same flop draw as a semi-bluff.
    const tag = decideTagTraced(flop, {
      equity: fixed(30),
      random: botRandom(below(chanceOf(flop, TAG_STYLE))),
    });
    expect(tag.value).toEqual(legal(flop, 'call'));
    expect(tag.action).toEqual(legal(flop, 'raise'));
    expect(tag.bluff?.reason).toBe('semi-bluff');
  });

  it('AC#3 the Rock semi-bluffs with 2 live opponents and not with 3', () => {
    expect(maxBluffOpponents(ROCK_STYLE)).toBe(2);
    const three = viewAfter(2, 'Qh 9h', THREE_LIVE, 'flop');
    expect(liveOpponents(three)).toBe(3);
    const check3 = legal(three, 'check');
    for (const seed of [below(chanceOf(three, ROCK_STYLE)), LOWEST_SEED, ...SEEDS]) {
      expect(rockTraced(three, seed, 5), `seed ${seed}`).toStrictEqual({
        action: check3,
        value: check3,
        bluff: null,
      });
    }

    const two = viewAfter(2, 'Qh 9h', TWO_LIVE, 'flop');
    expect(liveOpponents(two)).toBe(2);
    const decision = rockTraced(two, below(chanceOf(two, ROCK_STYLE)), 5);
    expect(decision.value).toEqual(legal(two, 'check'));
    expect(decision.action).toEqual(legal(two, 'bet'));
    expect(decision.bluff?.reason).toBe('semi-bluff');
  });

  it('AC#4 the Rock makes no continuation-bet or river bluff with any roll', () => {
    expect(ROCK_STYLE.bluffs.get('continuation-bet')?.probability).toBe(0);
    expect(ROCK_STYLE.bluffs.get('river-bluff')?.probability).toBe(0);
    const cbet = viewAfter(2, 'Jc 8d', HEADS_UP, 'flop');
    const riverAir = viewAfter(1, '9c 8d', RIVER_CHECKED, 'river');
    const riverMissed = viewAfter(1, 'Qh 9h', RIVER_CHECKED, 'river');
    for (const [view, cls, rule] of [
      [cbet, 'air', 'continuation-bet'],
      [riverAir, 'air', 'river-bluff'],
      [riverMissed, 'draw', 'river-bluff'],
    ] as const) {
      const label = `${view.street} ${cls}`;
      expect(classifyCombo(view.holeCards, view.board), label).toBe(cls);
      withRanges(view, pool(view, ['air'], 20), () => {
        expect(foldChance(view), label).toBe(1);
        const check = legal(view, 'check');
        for (const seed of [...SEEDS, LOWEST_SEED]) {
          expect(rockTraced(view, seed, 5), `${label} seed ${seed}`).toStrictEqual({
            action: check,
            value: check,
            bluff: null,
          });
        }
        // TAG bluffs the same spot with a low roll, so the spot is a bluff spot.
        const tag = decideTagTraced(view, {
          equity: fixed(5),
          random: botRandom(below(chanceOf(view, TAG_STYLE, rule))),
        });
        expect(tag.action, label).toEqual(legal(view, 'bet'));
        expect(tag.bluff?.reason, label).toBe(
          rule === 'continuation-bet' ? 'continuation-bet bluff' : 'river bluff',
        );
      });
    }
  });

  it('AC#5 rock.json authors the semi-bluff probability, its factors and zero c-bet and river-bluff probabilities', () => {
    expect(
      [...ROCK_STYLE.bluffs].map(([rule, { probability }]) => [rule, probability]).sort(),
    ).toEqual([
      ['continuation-bet', 0],
      ['river-bluff', 0],
      ['semi-bluff', 0.5],
    ]);
    expect(
      [...ROCK_STYLE.bluffFactors].map(([factor, { multiplier }]) => [factor, multiplier]).sort(),
    ).toEqual([
      ['acting-last', 1.5],
      ['scare-card', 1.2],
    ]);
    for (const { justification } of [
      ...ROCK_STYLE.bluffs.values(),
      ...ROCK_STYLE.bluffFactors.values(),
    ]) {
      expect(words(justification), justification).toBeGreaterThanOrEqual(10);
    }

    const copy = structuredClone(rock) as {
      bluffs: { rule: string; justification?: string }[];
    };
    for (const b of copy.bluffs) if (b.rule === 'semi-bluff') delete b.justification;
    let problems: readonly string[] = [];
    try {
      parseStyle(copy, 'rock.json');
    } catch (error) {
      expect(error).toBeInstanceOf(StyleValidationError);
      problems = (error as StyleValidationError).problems;
    }
    expect(problems).toEqual([
      'rock.json: style Rock bluff rule semi-bluff has no justification (at least 10 words)',
    ]);
  });

  it('AC#6 the same Rock view and seed always give the same decision', () => {
    const views = [
      flushDrawFlop(),
      flushDrawTurn(),
      viewAfter(1, '5c 4d', FLOP_ONE_BET, 'flop'),
      viewAfter(1, '5c 4d', TURN_ONE_BET, 'turn'),
      viewAfter(2, 'Qh 9h', TWO_LIVE, 'flop'),
      viewAfter(2, 'Qh 9h', THREE_LIVE, 'flop'),
      viewAfter(1, '9c 8d', RIVER_CHECKED, 'river'),
    ];
    for (const view of views) {
      for (const seed of SEEDS) {
        expect(decideStyleTraced(view, 'Rock', botRandom(seed))).toStrictEqual(
          decideStyleTraced(view, 'Rock', botRandom(seed)),
        );
      }
    }

    const view = flushDrawFlop();
    const p = chanceOf(view, ROCK_STYLE);
    const actions = [below(p), above(p)].map((seed, id) => {
      const action = decideStyle(view, 'Rock', botRandom(seed));
      expect(handleAdviceRequest({ id, kind: 'bot', style: 'Rock', view, seed })).toEqual({
        id,
        ok: true,
        value: action,
      });
      return action;
    });
    expect(actions[0]).toEqual(legal(view, 'bet'));
    expect(actions[1]).toEqual(legal(view, 'check'));
  });
});
