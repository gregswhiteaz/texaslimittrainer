// TASK-16.14: the Calling station never bluffs (REQ-110.6, REQ-111.5).
import { describe, expect, it, vi } from 'vitest';
import { classifyCombo, unseenCombos, type StrengthClass } from '../../src/advice/ranges';
import { bluffProbability, bluffTrace, foldChance } from '../../src/bots/bluff';
import { CALLING_STATION_STYLE, decideCallingStation } from '../../src/bots/calling-station';
import { decideStyle, decideStyleTraced } from '../../src/bots/decide';
import { MANIAC_STYLE } from '../../src/bots/maniac';
import { parseStyle, StyleValidationError, type BotStyleData } from '../../src/bots/style';
import { TAG_STYLE } from '../../src/bots/tag';
import { botRandom } from '../../src/engine/bot-random';
import { parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { handleAdviceRequest } from '../../src/table/advice-service';
import callingStation from '../../src/bots/styles/calling-station.json' with { type: 'json' };

vi.setConfig({ testTimeout: 120_000 });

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

/** UTG limps (and 1 or 2 more players limp), the SB (seat 2) raises to 8, BB folds, the limpers call. */
const PREFLOP_LINES = [
  '4c4 5f 6f 1f 2r8 3f 4c4',
  '4c4 5c4 6f 1f 2r8 3f 4c4 5c4',
  '4c4 5c4 6c4 1f 2r8 3f 4c4 5c4 6c4',
] as const;
/** Each live seat's flop check after the SB, by number of live opponents. */
const FLOP_CHECKS = ['2x 4x', '2x 4x 5x', '2x 4x 5x 6x'] as const;
/** The button (seat 1) raised; BB bets the flop and every other live seat calls before the button. */
const FLOP_ONE_BET = [
  '4f 5f 6f 1r8 2f 3c4 3b4',
  '4f 5f 6c4 1r8 2f 3c4 6c4 3b4 6c4',
  '4f 5c4 6c4 1r8 2f 3c4 5c4 6c4 3b4 5c4 6c4',
] as const;
/** As above preflop, then checked through to the river and checked to the button. */
const RIVER_CHECKED = [
  '4f 5f 6f 1r8 2f 3c4 3x 1x 3x 1x 3x',
  '4f 5f 6c4 1r8 2f 3c4 6c4 3x 6x 1x 3x 6x 1x 3x 6x',
  '4f 5c4 6c4 1r8 2f 3c4 5c4 6c4 3x 5x 6x 1x 3x 5x 6x 1x 3x 5x 6x',
] as const;

const below = (p: number): number => {
  for (let seed = 0; ; seed++) if (botRandom(seed).nextUint32() < p * 2 ** 32) return seed;
};
type Rule = 'semi-bluff' | 'continuation-bet' | 'river-bluff';
/** The style's rule probability in `view`, factors applied. */
const chanceOf = (view: PlayerView, style: BotStyleData, rule: Rule): number =>
  bluffProbability(view, style.bluffs.get(rule)?.probability ?? Number.NaN, style);
const SEEDS = Array.from({ length: 20 }, (_, i) => i);
/** The seed in 0..9,999 whose first draw is the lowest. */
const LOWEST_SEED = SEEDS.concat(Array.from({ length: 9_980 }, (_, i) => i + 20)).reduce(
  (best, seed) => (botRandom(seed).nextUint32() < botRandom(best).nextUint32() ? seed : best),
  0,
);
const legal = (view: PlayerView, type: Action['type']): Action => {
  const move = view.legalActions.find((a) => a.type === type);
  if (move === undefined) throw new Error(`no legal ${type}`);
  return move;
};
const liveOpponents = (view: PlayerView): number =>
  view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
const words = (text: string): number => (text.match(/\p{L}+/gu) ?? []).length;

interface Spot {
  label: string;
  view: PlayerView;
  live: number;
  cls: StrengthClass;
  rule: Rule;
  bluff: Action['type'];
}
const REASON: Record<Rule, string> = {
  'continuation-bet': 'continuation-bet bluff',
  'semi-bluff': 'semi-bluff',
  'river-bluff': 'river bluff',
};
type Row = [string, number, string, string, PlayerView['street'], StrengthClass, Rule];

/** Every bluff spot with 1, 2 and 3 live opponents. */
function spots(): Spot[] {
  return PREFLOP_LINES.flatMap((preflop, i) => {
    const at = (lines: readonly string[]): string => lines[i] as string;
    const rows: Row[] = [
      ['c-bet', 2, 'Jc 8d', preflop, 'flop', 'air', 'continuation-bet'],
      ['semi-bluff flop bet', 2, 'Qh 9h', preflop, 'flop', 'draw', 'semi-bluff'],
      [
        'semi-bluff turn bet',
        2,
        'Qh 9h',
        `${preflop} ${at(FLOP_CHECKS)}`,
        'turn',
        'draw',
        'semi-bluff',
      ],
      ['semi-bluff flop raise', 1, '5c 4d', at(FLOP_ONE_BET), 'flop', 'draw', 'semi-bluff'],
      ['river Air', 1, '9c 8d', at(RIVER_CHECKED), 'river', 'air', 'river-bluff'],
      ['river missed draw', 1, '6h 5h', at(RIVER_CHECKED), 'river', 'draw', 'river-bluff'],
    ];
    return rows.map(([label, seat, hole, line, street, cls, rule]) => ({
      label: `${label}, ${i + 1} live`,
      view: viewAfter(seat, hole, line, street),
      live: i + 1,
      cls,
      rule,
      bluff: label.endsWith('raise') ? 'raise' : 'bet',
    }));
  });
}

/** Runs `run` with, in c-bet and river spots, every live opponent's range replaced by the first 20 unseen Air
 *  combos (fold chance 1); semi-bluff spots keep the real ranges (no fold-chance condition). */
function inSpot<T>(spot: Spot, run: () => T): T {
  const { view } = spot;
  mock.ranges.clear();
  if (spot.rule !== 'semi-bluff') {
    const air = unseenCombos([...view.holeCards, ...view.board])
      .filter((c) => classifyCombo(c, view.board) === 'air')
      .slice(0, 20);
    expect(air).toHaveLength(20);
    for (const p of view.players)
      if (p.seat !== view.seat && !p.folded) mock.ranges.set(p.seat, air);
  }
  try {
    return run();
  } finally {
    mock.ranges.clear();
  }
}

describe('TASK-16.14 the Calling station never bluffs', () => {
  it('AC#1 calling-station.json holds zero continuation-bet, semi-bluff and river-bluff probabilities, each justified', () => {
    expect(
      [...CALLING_STATION_STYLE.bluffs]
        .map(([rule, { probability }]) => [rule, probability])
        .sort(),
    ).toEqual([
      ['continuation-bet', 0],
      ['river-bluff', 0],
      ['semi-bluff', 0],
    ]);
    for (const { justification } of CALLING_STATION_STYLE.bluffs.values()) {
      expect(words(justification), justification).toBeGreaterThanOrEqual(10);
    }
    expect(CALLING_STATION_STYLE.bluffFactors.size).toBe(0);
    expect(parseStyle(callingStation, 'calling-station.json')).toEqual(CALLING_STATION_STYLE);

    const problemsOf = (edit: (b: { rule: string; justification?: string }) => void) => {
      const copy = structuredClone(callingStation) as {
        bluffs: { rule: string; justification?: string }[];
      };
      copy.bluffs.forEach(edit);
      try {
        parseStyle(copy, 'calling-station.json');
      } catch (error) {
        expect(error).toBeInstanceOf(StyleValidationError);
        return (error as StyleValidationError).problems;
      }
      return [];
    };
    expect(
      problemsOf((b) => {
        if (b.rule === 'river-bluff') delete b.justification;
      }),
    ).toEqual([
      'calling-station.json: style Calling station bluff rule river-bluff has no justification (at least 10 words)',
    ]);
    expect(
      problemsOf((b) => {
        if (b.rule === 'semi-bluff') {
          b.justification = (b.justification ?? '').split(' ').slice(0, 9).join(' ');
          expect(words(b.justification)).toBe(9);
        }
      }),
    ).toEqual([
      'calling-station.json: style Calling station bluff rule semi-bluff has no justification (at least 10 words)',
    ]);
  });

  it('AC#2 with 1, 2 and 3 live opponents in every bluff spot the Calling station plays its value decision with any roll', () => {
    const all = spots();
    expect(all).toHaveLength(18);
    for (const spot of all) {
      const { view, label } = spot;
      expect(liveOpponents(view), label).toBe(spot.live);
      expect(classifyCombo(view.holeCards, view.board), label).toBe(spot.cls);
      inSpot(spot, () => {
        if (spot.rule !== 'semi-bluff') expect(foldChance(view), label).toBe(1);
        if (spot.bluff === 'raise') legal(view, 'raise');
        let value: Action | undefined;
        for (const seed of [...SEEDS, LOWEST_SEED, 0xffffffff]) {
          const v = decideCallingStation(view, { random: botRandom(seed) });
          expect(['check', 'call', 'fold'], `${label} seed ${seed}`).toContain(v.type);
          expect(
            decideStyleTraced(view, 'Calling station', botRandom(seed)),
            `${label} seed ${seed}`,
          ).toStrictEqual({
            action: v,
            value: v,
            bluff: null,
          });
          if (seed === LOWEST_SEED) value = v;
        }
        const v = value as Action;
        // The data alone blocks a bluff: the zero probabilities never fire, even on the lowest roll.
        expect(
          bluffTrace(view, v, CALLING_STATION_STYLE, botRandom(LOWEST_SEED)),
          label,
        ).toStrictEqual({ action: v, value: v, bluff: null });
        // A bluffing style bluffs the same spot with a low roll, so the spot is a real bluff spot.
        const style = spot.live === 3 ? MANIAC_STYLE : TAG_STYLE;
        const bluffed = bluffTrace(
          view,
          v,
          style,
          botRandom(below(chanceOf(view, style, spot.rule))),
        );
        expect(bluffed.action, label).toEqual(legal(view, spot.bluff));
        expect(bluffed.bluff?.reason, label).toBe(REASON[spot.rule]);
      });
    }
  });

  it('the same Calling station view and seed always give the same decision', () => {
    for (const spot of spots()) {
      inSpot(spot, () => {
        const view = spot.view;
        for (const seed of SEEDS) {
          expect(
            decideStyleTraced(view, 'Calling station', botRandom(seed)),
            `${spot.label} seed ${seed}`,
          ).toStrictEqual(decideStyleTraced(view, 'Calling station', botRandom(seed)));
          expect(
            handleAdviceRequest({ id: seed, kind: 'bot', style: 'Calling station', view, seed }),
            `${spot.label} seed ${seed}`,
          ).toEqual({
            id: seed,
            ok: true,
            value: decideStyle(view, 'Calling station', botRandom(seed)),
          });
        }
      });
    }
  });
});
