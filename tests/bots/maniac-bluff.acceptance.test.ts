// TASK-16.8: the Maniac bluffs with up to 3 opponents instead of betting any hand.
import { describe, expect, it, vi } from 'vitest';
import type { HoleCards } from '../../src/advice/equity';
import { classifyCombo, unseenCombos, type StrengthClass } from '../../src/advice/ranges';
import { breakEvenFoldRate, maxBluffOpponents, needsFoldChance } from '../../src/bots/bluff';
import { decideStyleTraced } from '../../src/bots/decide';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { findDeviation, parseStyle, StyleValidationError } from '../../src/bots/style';
import { TAG_STYLE } from '../../src/bots/tag';
import { botRandom } from '../../src/engine/bot-random';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import maniac from '../../src/bots/styles/maniac.json' with { type: 'json' };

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
const BOARD = '2h 7h 3c Jd 4s';
const BOARD_CARDS = parseCards(BOARD);
const TYPES = { f: 'fold', x: 'check', c: 'call', b: 'bet', r: 'raise' } as const;

/** Button 1: SB 2, BB 3, UTG 4, HJ 5, CO 6, BTN 1. Seat s's hole cards sit at deck (s - 2) mod 6 and +6; the
 *  flop at 13-15, the turn at 17 and the river at 19. */
function spotDeck(seat: number, hole: string): Card[] {
  const first = (seat + 4) % 6;
  const positions = [first, first + 6, 13, 14, 15, 17, 19];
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
  return playerView(state, seat as SeatNumber);
}

const live = (view: PlayerView): number =>
  view.players.filter((p) => p.seat !== view.seat && !p.folded).length;

/** The BB (seat 3) is checked to on the river with 3 live opponents (HJ folds) or 4 (everyone calls along). */
const RIVER_THREE = '4f 5f 6c4 1c4 2c2 3x 2b4 3c4 6c4 1c4 2b8 3c8 6c8 1c8 2x';
const RIVER_FOUR = '4f 5c4 6c4 1c4 2c2 3x 2b4 3c4 5c4 6c4 1c4 2b8 3c8 5c8 6c8 1c8 2x';
/** The BB (seat 3) is checked to on the flop with 3 or 4 live opponents. */
const FLOP_THREE = '4f 5f 6c4 1c4 2c2 3x 2x';
const FLOP_FOUR = '4f 5c4 6c4 1c4 2c2 3x 2x';
/** Heads-up river: folds to the SB, who completes; BB checks; SB bets and BB calls the flop and turn; SB checks. */
const RIVER_HEADS_UP = '4f 5f 6f 1f 2c2 3x 2b4 3c4 2b8 3c8 2x';
/** Heads-up flop: UTG limps, the SB (seat 2) raises to 8, BB folds, UTG calls. */
const CBET_HEADS_UP = '4c4 5f 6f 1f 2r8 3f 4c4';

/** The first `n` unseen combos (Kc 9d, Ah 9h and the board dead) that hold an ace and are `cls` on `board`. */
function aceCombos(
  cls: StrengthClass,
  n: number,
  board: readonly Card[] = BOARD_CARDS,
): HoleCards[] {
  const found = unseenCombos([...parseCards('Kc 9d Ah 9h'), ...BOARD_CARDS]).filter(
    (c) => classifyCombo(c, board) === cls && c.some((card) => Math.floor(card / 4) === 12),
  );
  expect(found.length, cls).toBeGreaterThanOrEqual(n);
  return found.slice(0, n);
}

/** Ace-high Air: it folds to a river bet and beats the hero's king-high. */
const ALL_AIR = aceCombos('air', 10);
const ALL_PAIR = aceCombos('pair', 10);
const FLOP_PAIR = aceCombos('pair', 10, BOARD_CARDS.slice(0, 3));

/** One seed whose first draw is below every bluff probability of both styles. */
const LOWEST = Math.min(
  ...[...TAG_STYLE.bluffs.values(), ...MANIAC_STYLE.bluffs.values()].map((r) => r.probability),
);
const BELOW = ((): number => {
  for (let seed = 0; ; seed++) if (botRandom(seed).nextUint32() < LOWEST * 2 ** 32) return seed;
})();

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

const decide = (view: PlayerView, style: 'Maniac' | 'TAG') =>
  decideStyleTraced(view, style, botRandom(BELOW));

const words = (text: string): number => (text.match(/\p{L}+/gu) ?? []).length;

describe('TASK-16.8 Maniac bluffs', () => {
  it('AC#1 maniac.json has no postflop check-to-bet deviation and keeps its other five', () => {
    expect(
      MANIAC_STYLE.deviations.map(({ street, advice, instead, probability, justification }) => ({
        street,
        advice,
        instead,
        probability,
        justification,
      })),
    ).toEqual([
      {
        street: 'preflop',
        advice: 'fold',
        instead: 'raise',
        probability: 0.45,
        justification:
          "Raising nearly half of the hands the chart folds against a bet more than doubles TAG's starting range and makes most of those entries raises, which puts the Maniac's VPIP and PFR inside their bands.",
      },
      {
        street: 'preflop',
        advice: 'call',
        instead: 'raise',
        probability: 0.6,
        justification:
          "Turning most of the chart's calls into raises means the Maniac rarely just calls before the flop, so its raises carry little information about its hand strength.",
      },
      {
        street: 'preflop',
        advice: 'check',
        instead: 'raise',
        probability: 0.6,
        justification:
          'In the big blind with only limpers in, the Maniac usually raises its free option, punishing limps and building pots it cannot win on hand strength alone.',
      },
      {
        street: 'postflop',
        advice: 'call',
        instead: 'raise',
        probability: 0.2,
        justification:
          'Raising some of the bets it would call keeps the pot growing with drawing and medium hands, while calling the rest keeps its postflop aggression inside its 65 to 85 percent band now that opponents so often fold or check to it.',
      },
      {
        street: 'postflop',
        advice: 'fold',
        instead: 'call',
        probability: 0.8,
        justification:
          'Calling most bets the pot odds say to fold makes the Maniac pay off value bets with weak hands, giving back the chips it wins with steals, and the extra calls help keep its postflop aggression inside its 65 to 85 percent band.',
      },
    ]);
    expect(findDeviation(MANIAC_STYLE, 'postflop', 'check')).toBeUndefined();
  });

  it('AC#2 the Maniac bluffs with 3 live opponents and not with 4', () => {
    expect(maxBluffOpponents(MANIAC_STYLE)).toBe(3);
    expect(maxBluffOpponents(TAG_STYLE)).toBe(2);

    const three = viewAfter(3, 'Kc 9d', RIVER_THREE);
    const four = viewAfter(3, 'Kc 9d', RIVER_FOUR);
    expect([three.street, four.street]).toEqual(['river', 'river']);
    expect([live(three), live(four)]).toEqual([3, 4]);
    expect(classifyCombo(three.holeCards, three.board)).toBe('air');
    const bet: Action = { seat: 3, type: 'bet', amount: 8 };
    withRanges(three, ALL_AIR, () => {
      const maniacRiver = decide(three, 'Maniac');
      expect(maniacRiver.value).toEqual({ seat: 3, type: 'check' });
      expect(maniacRiver.action).toEqual(bet);
      expect(maniacRiver.bluff?.reason).toBe('river bluff');
      if (maniacRiver.bluff?.reason !== 'river bluff') throw new Error('no river bluff');
      expect(maniacRiver.bluff.foldChance).toBeGreaterThanOrEqual(breakEvenFoldRate(three, bet));
      expect(decide(three, 'TAG')).toEqual({
        action: { seat: 3, type: 'check' },
        value: { seat: 3, type: 'check' },
        bluff: null,
      });
    });
    withRanges(four, ALL_AIR, () => {
      expect(decide(four, 'Maniac')).toEqual({
        action: { seat: 3, type: 'check' },
        value: { seat: 3, type: 'check' },
        bluff: null,
      });
    });

    const flopThree = viewAfter(3, 'Ah 9h', FLOP_THREE);
    const flopFour = viewAfter(3, 'Ah 9h', FLOP_FOUR);
    expect([flopThree.street, flopFour.street]).toEqual(['flop', 'flop']);
    expect([live(flopThree), live(flopFour)]).toEqual([3, 4]);
    expect(classifyCombo(flopThree.holeCards, flopThree.board)).toBe('draw');
    withRanges(flopThree, FLOP_PAIR, () => {
      const semi = decide(flopThree, 'Maniac');
      expect(semi.value).toEqual({ seat: 3, type: 'check' });
      expect(semi.action).toEqual({ seat: 3, type: 'bet', amount: 4 });
      expect(semi.bluff?.reason).toBe('semi-bluff');
    });
    withRanges(flopFour, FLOP_PAIR, () => {
      const value = decide(flopFour, 'Maniac');
      expect(value.value).toEqual({ seat: 3, type: 'check' });
      expect(value).toEqual({ action: value.value, value: value.value, bluff: null });
    });
  });

  it('AC#3 maniac.json authors every bluff probability and factor with a justification', () => {
    expect([...MANIAC_STYLE.bluffs].map(([rule, { probability }]) => [rule, probability])).toEqual([
      ['river-bluff', 0.8],
      ['continuation-bet', 1],
      ['semi-bluff', 1],
    ]);
    expect(
      [...MANIAC_STYLE.bluffFactors].map(([factor, { multiplier }]) => [factor, multiplier]),
    ).toEqual([
      ['scare-card', 1.3],
      ['acting-last', 1.2],
    ]);
    for (const entry of [...MANIAC_STYLE.bluffs.values(), ...MANIAC_STYLE.bluffFactors.values()]) {
      expect(words(entry.justification)).toBeGreaterThanOrEqual(10);
    }

    const copy = structuredClone(maniac) as { bluffs: Record<string, unknown>[] };
    for (const entry of copy.bluffs) if (entry.rule === 'semi-bluff') delete entry.justification;
    let problems: readonly string[] = [];
    try {
      parseStyle(copy, 'maniac.json');
    } catch (error) {
      expect(error).toBeInstanceOf(StyleValidationError);
      problems = (error as StyleValidationError).problems;
    }
    expect(problems).toEqual([
      'maniac.json: style Maniac bluff rule semi-bluff has no justification (at least 10 words)',
    ]);
  });

  it('REQ-110.4 the Maniac river-bluffs and c-bets without a likely fold, TAG does not', () => {
    for (const rule of ['river-bluff', 'continuation-bet'] as const) {
      expect(needsFoldChance(MANIAC_STYLE, rule), rule).toBe(false);
      expect(needsFoldChance(TAG_STYLE, rule), rule).toBe(true);
    }

    const river = viewAfter(3, 'Kc 9d', RIVER_HEADS_UP);
    expect(river.street).toBe('river');
    expect(live(river)).toBe(1);
    withRanges(river, ALL_PAIR, () => {
      const maniacRiver = decide(river, 'Maniac');
      expect(maniacRiver.value).toEqual({ seat: 3, type: 'check' });
      expect(maniacRiver.action).toEqual({ seat: 3, type: 'bet', amount: 8 });
      expect(maniacRiver.bluff).toEqual({
        reason: 'river bluff',
        foldChance: 0,
        breakEvenFoldRate: breakEvenFoldRate(river, { seat: 3, type: 'bet', amount: 8 }),
      });
      expect(decide(river, 'TAG').action).toEqual({ seat: 3, type: 'check' });
    });

    const flop = viewAfter(2, 'Kc 9d', CBET_HEADS_UP);
    expect(flop.street).toBe('flop');
    expect(live(flop)).toBe(1);
    expect(classifyCombo(flop.holeCards, flop.board)).toBe('air');
    withRanges(flop, FLOP_PAIR, () => {
      const cbet = decide(flop, 'Maniac');
      expect(cbet.value).toEqual({ seat: 2, type: 'check' });
      expect(cbet.action).toEqual({ seat: 2, type: 'bet', amount: 4 });
      expect(cbet.bluff?.reason).toBe('continuation-bet bluff');
      expect(cbet.bluff !== null && 'foldChance' in cbet.bluff && cbet.bluff.foldChance).toBe(0);
      expect(decide(flop, 'TAG').action).toEqual({ seat: 2, type: 'check' });
    });

    // Semi-bluffs have no fold-chance condition for either style (REQ-110.4).
    expect(MANIAC_STYLE.bluffs.has('semi-bluff')).toBe(true);
    expect(TAG_STYLE.bluffs.has('semi-bluff')).toBe(true);
  });
});
