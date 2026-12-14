// TASK-17.1: flop and turn bet ranges keep the balanced bluff share.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeEquity, type HoleCards } from '../../src/advice/equity';
import { recommendPostflop, toPct } from '../../src/advice/postflop';
import {
  classifyCombo,
  estimateOpponentRanges,
  narrowRange,
  potInBetsBefore,
  type NarrowingAction,
  type ObservedOpponent,
} from '../../src/advice/ranges';
import { ACTION_RANGE_ADVICE } from '../../src/advice/recommend';
import { formatCard, parseCards, type Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { REPO_ROOT } from '../support/sandbox';

const STAKES_4_8 = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
const ALL_CARDS: readonly Card[] = Array.from({ length: 52 }, (_, i) => i);
/** Button 1: SB 2, BB 3, UTG 4, HJ 5, CO 6, BTN 1. Seat 3's hole cards sit at deck 1 and 7. */
const HERO_POSITIONS = [1, 7];
const BOARD_POSITIONS = [13, 14, 15, 17, 19];

type Step = [SeatNumber, Action['type'], number?];

/** A deck with the hero's (seat 3) cards and the board at their deal positions; other cards fill in order. */
function spotDeck(hero: string, board: string): Card[] {
  const positions = [...HERO_POSITIONS, ...BOARD_POSITIONS];
  const fixed = new Map(parseCards(`${hero} ${board}`).map((card, i) => [positions[i], card]));
  const used = new Set(fixed.values());
  const filler = ALL_CARDS.filter((card) => !used.has(card));
  return Array.from({ length: 52 }, (_, i) => fixed.get(i) ?? (filler.shift() as Card));
}

function viewAfter(deck: readonly Card[], steps: Step[], seat: SeatNumber): PlayerView {
  let state = createHand({
    stakes: STAKES_4_8,
    seats: [1, 2, 3, 4, 5, 6].map((s) => ({ seat: s as SeatNumber, stack: 160 })),
    button: 1,
    deck,
  });
  for (const [s, type, amount] of steps) {
    const action = (amount === undefined ? { seat: s, type } : { seat: s, type, amount }) as Action;
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
    state = result.state;
  }
  return playerView(state, seat);
}

const combo = (text: string): HoleCards => parseCards(text) as unknown as HoleCards;
const combos = (...texts: string[]): HoleCards[] => texts.map(combo);
const names = (range: readonly HoleCards[]): string[] =>
  range.map((c) => c.map(formatCard).join(''));
const nameSet = (range: readonly HoleCards[]): Set<string> =>
  new Set(
    range.map((c) =>
      [...c]
        .sort((a, b) => a - b)
        .map(formatCard)
        .join(''),
    ),
  );

/** The worked example: Strong KhKd 8h7h, Pair AhKh 9h9d, Draw 6h5h Th9h, Air QhJh Ac2c. */
const FIXTURE = combos('Kh Kd', '8h 7h', 'Ah Kh', '9h 9d', '6h 5h', 'Th 9h', 'Qh Jh', 'Ac 2c');
const FLOP = parseCards('Ks 8d 7c');
const VALUE = ['KhKd', '8h7h', 'AhKh', '9h9d', '6h5h', 'Th9h'];

/** UTG (4) limps, HJ/CO/BTN fold, SB (2) completes, BB (3) checks; on the flop SB bets: P = 12 / 4 = 3. */
const SB_FLOP_BET: Step[] = [
  [4, 'call', 4],
  [5, 'fold'],
  [6, 'fold'],
  [1, 'fold'],
  [2, 'call', 2],
  [3, 'check'],
  [2, 'bet', 4],
];
const sbBetView = () => viewAfter(spotDeck('Ad Qd', 'Ks 8d 7c 2h 3s'), SB_FLOP_BET, 3);

describe('TASK-17.1 balanced bluff share in flop and turn bet ranges', () => {
  it('AC#1 a flop bet with P = 3 keeps QhJh and with P = 6 keeps no Air', () => {
    expect(FIXTURE.map((c) => classifyCombo(c, FLOP))).toEqual([
      'strong',
      'strong',
      'pair',
      'pair',
      'draw',
      'draw',
      'air',
      'air',
    ]);
    expect(names(narrowRange(FIXTURE, FLOP, 'bet', 3))).toEqual([...VALUE, 'QhJh']);
    expect(names(narrowRange(FIXTURE, FLOP, 'bet', 6))).toEqual(VALUE);
  });

  it('AC#2 a turn bet of $8 into $20 uses P = 2.5 unrounded and keeps 2 Air', () => {
    // UTG (4) and SB (2) limp, BB (3) checks: $12. Flop: SB bets 4, BB folds, UTG calls: $20. Turn: SB bets 8.
    const view = viewAfter(
      spotDeck('Ad Qd', 'Ks 8d 7c 2h 3s'),
      [
        [4, 'call', 4],
        [5, 'fold'],
        [6, 'fold'],
        [1, 'fold'],
        [2, 'call', 2],
        [3, 'check'],
        [2, 'bet', 4],
        [3, 'fold'],
        [4, 'call', 4],
        [2, 'bet', 8],
      ],
      4,
    );
    expect(view.street).toBe('turn');
    expect(view.actions.at(-1)).toMatchObject({ street: 'turn', seat: 2, type: 'bet', added: 8 });
    expect(potInBetsBefore(view, 2, 'turn')).toBe(2.5);

    const turn = parseCards('Ks 8d 7c 2h');
    const value = combos('Kh Kd', '8h 7h', 'Ah Kh', '9h 9d', '6h 5h', 'Th 9h', 'Ac 2c');
    const air = combos('Qh Jh', 'Jc 4d', 'Tc 3d', 'Ad 3s');
    for (const c of value) expect(classifyCombo(c, turn), names([c])[0]).not.toBe('air');
    for (const c of air) expect(classifyCombo(c, turn), names([c])[0]).toBe('air');
    const range = [...value, ...air];
    // a = ⌊7 ÷ 3.5⌋ = 2: the two lowest Air combos (ten high, then jack high), kept in input order.
    expect(names(narrowRange(range, turn, 'bet', 2.5))).toEqual([...names(value), 'Jc4d', 'Tc3d']);
    // Rounding P to 3 would give ⌊7 ÷ 4⌋ = 1.
    expect(names(narrowRange(range, turn, 'bet', 3))).toEqual([...names(value), 'Tc3d']);
  });

  it('AC#3 with fewer Air combos than the share all Air is kept and nothing is added', () => {
    // a = ⌊6 ÷ 2⌋ = 3, but only 2 Air combos are in the range.
    expect(names(narrowRange(FIXTURE, FLOP, 'bet', 1))).toEqual(names(FIXTURE));
    const input = nameSet(FIXTURE);
    for (const p of [0, 0.5, 1, 2, 2.5, 3, 6, 100]) {
      const narrowed = narrowRange(FIXTURE, FLOP, 'bet', p);
      for (const name of nameSet(narrowed)) expect(input.has(name), `P = ${p}: ${name}`).toBe(true);
      expect(narrowed.length).toBeLessThanOrEqual(FIXTURE.length);
    }
  });

  it('AC#4 the bluff combo is Jc3h and the result does not depend on input order', () => {
    const range = combos('Kh Kd', '8h 7h', 'Ah Kh', '9h 9d', 'Jh 5c', 'Jd 3s', 'Jc 3h');
    for (const c of combos('Jh 5c', 'Jd 3s', 'Jc 3h')) expect(classifyCombo(c, FLOP)).toBe('air');
    // a = ⌊4 ÷ 4⌋ = 1: jack high for all three, then 3 < 5, then the jack's suit c < d.
    const narrowed = narrowRange(range, FLOP, 'bet', 3);
    expect(names(narrowed)).toEqual(['KhKd', '8h7h', 'AhKh', '9h9d', 'Jc3h']);
    expect(narrowRange(range, FLOP, 'bet', 3)).toEqual(narrowed);
    const reversed = [...range]
      .reverse()
      .map(([lo, hi]): HoleCards => (lo < hi ? [hi, lo] : [lo, hi]));
    expect(nameSet(narrowRange(reversed, FLOP, 'bet', 3))).toEqual(nameSet(narrowed));
  });

  it('AC#5 check, call and raise keep today’s classes and add no Air', () => {
    const expected: [NarrowingAction, string[]][] = [
      ['check', ['AhKh', '9h9d', '6h5h', 'Th9h', 'QhJh', 'Ac2c']],
      ['call', ['AhKh', '9h9d', '6h5h', 'Th9h']],
      ['raise', ['KhKd', '8h7h', '6h5h', 'Th9h']],
    ];
    for (const [action, kept] of expected) {
      expect(names(narrowRange(FIXTURE, FLOP, action)), action).toEqual(kept);
      expect(narrowRange(FIXTURE, FLOP, action, 3), action).toEqual(
        narrowRange(FIXTURE, FLOP, action),
      );
    }
    expect(names(narrowRange(FIXTURE, FLOP, 'bet'))).toEqual(VALUE);
  });

  it('AC#6 the hint against a flop bet counts the bluff share and Ad Qd gains equity', () => {
    const hero = combo('Ad Qd');
    const withAir = narrowRange(FIXTURE, FLOP, 'bet', 3);
    expect(names(withAir)).toContain('QhJh');
    const equity = (range: readonly HoleCards[]) =>
      computeEquity({ hero, board: FLOP, opponents: [range] });
    const now = equity(withAir);
    const before = equity(narrowRange(FIXTURE, FLOP, 'bet'));
    expect(now.method).toBe('exact');
    expect(before.method).toBe('exact');
    expect(now.hero.equity).toBeGreaterThan(before.hero.equity);

    const view = sbBetView();
    expect(view.seat).toBe(3);
    expect(view.board).toEqual(FLOP);
    expect(potInBetsBefore(view, 2, 'flop')).toBe(3);
    const ranges = estimateOpponentRanges(view);
    const sb = ranges.find((o) => o.seat === 2);
    expect(sb).toBeDefined();
    const start = sb?.start ?? [];
    expect(sb?.combos).toEqual(narrowRange(start, FLOP, 'bet', 3));
    expect(sb?.combos.some((c) => classifyCombo(c, FLOP) === 'air')).toBe(true);

    const hint = recommendPostflop(view, ACTION_RANGE_ADVICE);
    const todays = ranges.map((o) => (o.seat === 2 ? narrowRange(start, FLOP, 'bet') : o.combos));
    const old = computeEquity({
      hero: view.holeCards as HoleCards,
      board: FLOP,
      opponents: todays,
    });
    expect(hint.equityPct).toBeGreaterThan(toPct(old.hero.equity));
  });

  it('AC#7 observed opponents get the same Air share and ranges.ts imports no bot or style code', () => {
    const view = sbBetView();
    const observed: ObservedOpponent[] = [{ seat: 2, hands: 40, vpip: 40, pfr: 10 }];
    const typical = estimateOpponentRanges(view).find((o) => o.seat === 2);
    const sb = estimateOpponentRanges(view, observed).find((o) => o.seat === 2);
    expect(sb?.basis.text).toBe('based on 40 hands of this opponent');
    expect(sb?.start).not.toEqual(typical?.start);
    expect(sb?.combos).toEqual(narrowRange(sb?.start ?? [], FLOP, 'bet', 3));
    expect(sb?.combos.some((c) => classifyCombo(c, FLOP) === 'air')).toBe(true);

    const source = readFileSync(join(REPO_ROOT, 'src/advice/ranges.ts'), 'utf8');
    const specifiers = [...source.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] ?? '');
    expect(specifiers.length).toBeGreaterThan(0);
    for (const spec of specifiers) {
      expect(spec, spec).not.toMatch(/(^|\/)(bots|table|ui|stats|style)(\/|$)/);
    }
    expect(source).not.toMatch(/\b(fetch|localStorage|indexedDB)\b/);
    // range, board, action, P / view, seat, street: no style argument.
    expect(narrowRange.length).toBe(4);
    expect(potInBetsBefore.length).toBe(3);
  });

  it('AC#8 the golden change log lists every re-authored spot with a reason', () => {
    const read = (file: string) => readFileSync(join(REPO_ROOT, file), 'utf8');
    const spots = (
      JSON.parse(read('tests/golden/postflop-spots.json')) as {
        spots: { id: string; street: string }[];
      }
    ).spots;
    const examples = (
      JSON.parse(read('tests/golden/graded-examples.json')) as { examples: { id: string }[] }
    ).examples;
    const ids = new Set([...spots.map((s) => s.id), ...examples.map((e) => e.id)]);

    const doc = read('docs/advice/golden-spots.md');
    const heading = '## Changes from TASK-17.1 (balanced bluff share)';
    const start = doc.indexOf(heading);
    expect(start).toBeGreaterThanOrEqual(0);
    const next = doc.indexOf('\n## ', start + heading.length);
    const section = doc.slice(start, next === -1 ? undefined : next);
    expect(section).toMatch(/Recommended actions changed: (none|\d+)\./);

    const rows = section
      .split('\n')
      .filter((line) => /^\| `/.test(line))
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    const listedOld = new Set<string>();
    for (const [oldCell = '', newCell = '', reason = ''] of rows) {
      const oldId = oldCell.replace(/`/g, '');
      const newId = newCell.replace(/`/g, '');
      listedOld.add(oldId);
      expect(ids.has(newId), newId).toBe(true);
      expect(reason.length, oldId).toBeGreaterThan(20);
      if (oldId === newId) expect(reason, oldId).toMatch(/[Ii]d kept/);
      else expect(ids.has(oldId), oldId).toBe(false);
    }
    // Every spot or example the change broke (spec §3 prototype) is listed.
    for (const id of [
      '6max-flop-sb-fold-64s',
      '6max-flop-bb-fold-95o',
      'hu-flop-btn-fold-73s',
      'fr-flop-btn-fold-66',
      '6max-turn-utg-fold-a7s',
      '6max-turn-co-fold-22',
      'fr-river-utg-fold-jts',
      'graded-postflop-fold-minor-6max-flop-gutshot',
    ]) {
      expect(listedOld.has(id), id).toBe(true);
    }

    expect(spots).toHaveLength(120);
    const count = (street: string) => spots.filter((s) => s.street === street).length;
    expect([count('flop'), count('turn'), count('river')]).toEqual([45, 40, 35]);
  });
});
