// TASK-17.2: river bet ranges keep the balanced share of Air and missed draws; bots and hints share the narrowing.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { HoleCards } from '../../src/advice/equity';
import {
  classifyCombo,
  estimateOpponentRanges,
  narrowRange,
  potInBetsBefore,
  type NarrowingAction,
  type ObservedOpponent,
  type OpponentRange,
} from '../../src/advice/ranges';
import { recommend, userAdviceOptions } from '../../src/advice/recommend';
import { decideTag } from '../../src/bots/tag';
import { botRandom } from '../../src/engine/bot-random';
import { formatCard, parseCards, type Card } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import {
  applyAction,
  createHand,
  type Action,
  type HandState,
  type SeatNumber,
} from '../../src/engine/hand';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { Xoshiro128 } from '../../src/engine/seeded-random';
import { handleAdviceRequest } from '../../src/table/advice-service';
import {
  applyUserAction,
  botTurn,
  completedHand,
  countObserved,
  dealHand,
  nextHand,
  nextStep,
  rebuy,
  seatSession,
  stepBot,
  userObservedSnapshot,
  type BotStyle,
  type CompletedHand,
  type ObservedCounts,
  type TableState,
} from '../../src/table/session';
import { checkOrCall } from '../support/session-play';
import { REPO_ROOT } from '../support/sandbox';

vi.setConfig({ testTimeout: 30_000 });

const spy = vi.hoisted(() => ({
  calls: [] as {
    view: PlayerView;
    observed: readonly ObservedOpponent[] | undefined;
    result: readonly OpponentRange[];
  }[],
}));

vi.mock('../../src/advice/ranges', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/advice/ranges')>();
  return {
    ...actual,
    estimateOpponentRanges: (view: PlayerView, observed?: readonly ObservedOpponent[]) => {
      const result = actual.estimateOpponentRanges(view, observed);
      spy.calls.push({ view, observed, result });
      return result;
    },
  };
});

const STAKES_4_8 = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
const ALL_CARDS: readonly Card[] = Array.from({ length: 52 }, (_, i) => i);
/** Button 1: SB 2, BB 3, UTG 4, HJ 5, CO 6, BTN 1. Seat 3's hole cards sit at deck 1 and 7. */
const POSITIONS = [1, 7, 13, 14, 15, 17, 19];
const STYLES: readonly BotStyle[] = ['TAG', 'Calling station', 'Maniac', 'Rock'];

type Step = [SeatNumber, Action['type'], number?];

/** Seat 3's cards then the board at their deal positions; the other cards fill in order. */
function spotDeck(cards: string): Card[] {
  const fixed = new Map(parseCards(cards).map((card, i) => [POSITIONS[i], card]));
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

const RIVER = parseCards('Kh 9h 4c 2s Jd');
const VALUE_8 = ['Ks Kc', '9s 9c', 'Ad Kd', 'Qs Js', 'Kc Qc', 'Jc Tc', '4d 4s', '2c 2d'];
const DRAWS = ['Ah 8h', '7h 6h', '5h 3h'];
const AIRS = ['8c 7d', '6c 5d', 'Ac Td'];
/** AC#1 fixture: 8 Strong/Pair, 3 Draw (missed draws), 3 Air, mixed in input order. */
const FIXTURE = combos(
  'Ks Kc',
  'Ah 8h',
  '9s 9c',
  '8c 7d',
  'Ad Kd',
  '7h 6h',
  'Qs Js',
  '6c 5d',
  'Kc Qc',
  '5h 3h',
  'Jc Tc',
  'Ac Td',
  '4d 4s',
  '2c 2d',
);
const isValue = (c: HoleCards, board: readonly Card[]) =>
  ['strong', 'pair'].includes(classifyCombo(c, board));

/** UTG (4) limps, HJ/CO/BTN fold, SB (2) completes, BB (3) checks. */
const LIMPED: Step[] = [
  [4, 'call', 4],
  [5, 'fold'],
  [6, 'fold'],
  [1, 'fold'],
  [2, 'call', 2],
  [3, 'check'],
];
const CHECKED_TO_RIVER: Step[] = [
  ...LIMPED,
  [2, 'check'],
  [3, 'check'],
  [4, 'check'],
  [2, 'check'],
  [3, 'check'],
  [4, 'check'],
];

/** `start` narrowed by checks on the flop and turn, with the nothing-left rule. */
function checkedToRiver(start: readonly HoleCards[], board: readonly Card[]): HoleCards[] {
  let prev = [...start];
  for (const size of [3, 4]) {
    const checked = narrowRange(prev, board.slice(0, size), 'check');
    if (checked.length > 0) prev = checked;
  }
  return prev;
}

const perSeat = (ranges: readonly OpponentRange[]) =>
  ranges.map(({ seat, combos: c }) => ({ seat, combos: c }));

/** A cheap seeded policy: any legal action (no equity work). */
function randomLegal(seed: number): (view: PlayerView) => Action {
  const random = new Xoshiro128(seed);
  return (view) => view.legalActions[random.nextUint32() % view.legalActions.length] as Action;
}

describe('TASK-17.2 river bluff share', () => {
  it('AC#1 a river bet into 3 big bets keeps the 8 value combos plus the 2 lowest Air or Draw combos', () => {
    for (const text of VALUE_8) expect(isValue(combo(text), RIVER), text).toBe(true);
    for (const text of DRAWS) expect(classifyCombo(combo(text), RIVER), text).toBe('draw');
    for (const text of AIRS) expect(classifyCombo(combo(text), RIVER), text).toBe('air');

    // k = 8, P = 3: a = ⌊8 ÷ 4⌋ = 2, 5h3h (five high, Draw) and 6c5d (six high, Air).
    expect(names(narrowRange(FIXTURE, RIVER, 'bet', 3))).toEqual([
      'KsKc',
      '9s9c',
      'AdKd',
      'QsJs',
      '6c5d',
      'KcQc',
      '5h3h',
      'JcTc',
      '4d4s',
      '2c2d',
    ]);
  });

  it('AC#2 missed draws are kept lowest first: 5h3h at P = 3, 5h3h and 7h6h at P = 1', () => {
    const range = combos('Ks Kc', '9s 9c', 'Ad Kd', 'Qs Js', 'Ah 8h', '7h 6h', '5h 3h');
    expect(range.map((c) => classifyCombo(c, RIVER))).toEqual([
      'strong',
      'strong',
      'pair',
      'pair',
      'draw',
      'draw',
      'draw',
    ]);
    expect(names(narrowRange(range, RIVER, 'bet', 3))).toEqual([
      'KsKc',
      '9s9c',
      'AdKd',
      'QsJs',
      '5h3h',
    ]);
    const atOne = names(narrowRange(range, RIVER, 'bet', 1));
    expect(atOne).toEqual(['KsKc', '9s9c', 'AdKd', 'QsJs', '7h6h', '5h3h']);
    expect(atOne).not.toContain('Ah8h');
    // Order-free: reversed input gives the same set.
    expect(new Set(names(narrowRange([...range].reverse(), RIVER, 'bet', 1)))).toEqual(
      new Set(atOne),
    );
  });

  it('AC#3 with fewer Air and Draw combos than the share all are kept and none added', () => {
    const range = combos(...VALUE_8, '5h 3h', '6c 5d', 'Ac Td');
    // k = 8, P = 1: a = 4, but only 3 Air or Draw combos.
    const narrowed = narrowRange(range, RIVER, 'bet', 1);
    expect(narrowed).toHaveLength(11);
    expect(names(narrowed)).toEqual(names(range));
    for (const c of narrowed) expect(range).toContain(c);
  });

  it('AC#4 river check, call and raise keep today’s classes', () => {
    const cases: [NarrowingAction, string[]][] = [
      ['check', ['AdKd', 'QsJs', 'KcQc', 'JcTc', 'Ah8h', '7h6h', '5h3h', '8c7d', '6c5d', 'AcTd']],
      ['call', ['AdKd', 'QsJs', 'KcQc', 'JcTc', 'Ah8h', '7h6h', '5h3h']],
      ['raise', ['KsKc', '9s9c', '4d4s', '2c2d', 'Ah8h', '7h6h', '5h3h']],
    ];
    for (const [action, kept] of cases) {
      const without = narrowRange(FIXTURE, RIVER, action);
      expect(new Set(names(without)), action).toEqual(new Set(kept));
      expect(without, action).toHaveLength(kept.length);
      expect(narrowRange(FIXTURE, RIVER, action, 3), action).toEqual(without);
    }

    const deck = spotDeck('Ad Qd Kh 9h 4c 2s Jd');
    const expectRiver = (view: PlayerView, seat: SeatNumber, action: NarrowingAction) => {
      expect(view.street).toBe('river');
      const opp = estimateOpponentRanges(view).find((o) => o.seat === seat);
      expect(opp, `seat ${seat}`).toBeDefined();
      const prev = checkedToRiver(opp?.start ?? [], view.board);
      const narrowed = narrowRange(prev, view.board, action);
      expect(narrowed.length, action).toBeGreaterThan(0);
      expect(opp?.combos, action).toEqual(narrowed);
    };
    // The SB checks the river (seen by the BB).
    expectRiver(viewAfter(deck, [...CHECKED_TO_RIVER, [2, 'check']], 3), 2, 'check');
    // The BB bets, UTG calls (seen by the SB).
    expectRiver(
      viewAfter(deck, [...CHECKED_TO_RIVER, [2, 'check'], [3, 'bet', 8], [4, 'call', 8]], 2),
      4,
      'call',
    );
    // The SB bets, the BB raises, UTG calls (seen by the SB): the BB raised.
    expectRiver(
      viewAfter(deck, [...CHECKED_TO_RIVER, [2, 'bet', 8], [3, 'raise', 16], [4, 'call', 16]], 2),
      3,
      'raise',
    );
  });

  it('AC#5 bot and hint advice estimate identical ranges on the flop, turn and river', () => {
    const deck = spotDeck('Ad Qd Kh 9h 4c 2s Jd');
    // The SB bets every street; the BB (seat 3, the viewer) and UTG call.
    const flopSteps: Step[] = [...LIMPED, [2, 'bet', 4]];
    const turnSteps: Step[] = [...flopSteps, [3, 'call', 4], [4, 'call', 4], [2, 'bet', 8]];
    const riverSteps: Step[] = [...turnSteps, [3, 'call', 8], [4, 'call', 8], [2, 'bet', 8]];
    const views = [flopSteps, turnSteps, riverSteps].map((steps) => viewAfter(deck, steps, 3));
    expect(views.map((v) => v.street)).toEqual(['flop', 'turn', 'river']);

    for (const view of views) {
      spy.calls.length = 0;
      recommend(view, userAdviceOptions());
      expect(spy.calls, `hint ${view.street}`).toHaveLength(1);
      const hint = perSeat(spy.calls[0]?.result ?? []);

      spy.calls.length = 0;
      decideTag(view, { random: botRandom(1) });
      if (view.street === 'river') {
        for (const [i, style] of STYLES.entries()) {
          const response = handleAdviceRequest({ id: i, kind: 'bot', view, style, seed: 7 });
          expect(response.ok, style).toBe(true);
        }
      }
      expect(spy.calls.length, `bot ${view.street}`).toBeGreaterThan(0);
      for (const call of spy.calls) {
        expect(call.view).toBe(view);
        expect(perSeat(call.result), view.street).toEqual(hint);
      }
    }

    const river = views[2] as PlayerView;
    const sb = estimateOpponentRanges(river).find((o) => o.seat === 2);
    expect(sb).toBeDefined();
    // Flop and turn bets narrowed with their own P, then the river bet with the river's P.
    let prev = [...(sb?.start ?? [])];
    for (const [street, size] of [
      ['flop', 3],
      ['turn', 4],
    ] as const) {
      const n = narrowRange(
        prev,
        river.board.slice(0, size),
        'bet',
        potInBetsBefore(river, 2, street),
      );
      if (n.length > 0) prev = n;
    }
    expect(sb?.combos).toEqual(
      narrowRange(prev, river.board, 'bet', potInBetsBefore(river, 2, 'river')),
    );
    expect(sb?.combos.some((c) => !isValue(c, river.board))).toBe(true);
  });

  it('AC#6 a bot decision after 30 observed hands uses the typical-player basis only', () => {
    const policy = randomLegal(42);
    let table: TableState = seatSession();
    let counts: ObservedCounts = {};
    let snapshot: ObservedOpponent[] = [];
    let botView: { view: PlayerView; style: BotStyle; seed: number } | null = null;
    let userView: PlayerView | null = null;
    for (let n = 1; n <= 200 && userView === null; n++) {
      if (nextStep(table) === 'rebuy') table = rebuy(table);
      table = dealHand(table, replayCodeFromWords([n, 7, 7, 7]));
      const ready = snapshot.some((o) => o.hands >= 30);
      while (nextStep(table) !== 'done') {
        const hand = table.hand as HandState;
        const postflop = hand.street !== 'preflop';
        if (nextStep(table) === 'bot') {
          if (ready && postflop && botView === null) {
            const turn = botTurn(table);
            botView = { view: turn.view, style: turn.style, seed: turn.seed };
          }
          table = stepBot(table, policy);
        } else {
          if (ready && postflop && botView !== null && userView === null) {
            userView = playerView(hand, table.config.userSeat);
          }
          table = applyUserAction(table, checkOrCall(hand));
        }
      }
      counts = countObserved(counts, completedHand(table) as CompletedHand);
      table = nextHand(table);
      if (!ready) snapshot = userObservedSnapshot(table, counts);
    }
    expect(snapshot.some((o) => o.hands >= 30)).toBe(true);
    expect(botView).not.toBeNull();
    expect(userView).not.toBeNull();
    const { view, style, seed } = botView as { view: PlayerView; style: BotStyle; seed: number };

    spy.calls.length = 0;
    for (const s of new Set([style, ...STYLES])) {
      expect(handleAdviceRequest({ id: 1, kind: 'bot', view, style: s, seed }).ok, s).toBe(true);
    }
    decideTag(view, { random: botRandom(seed), observedOpponents: snapshot });
    expect(spy.calls.length).toBeGreaterThan(0);
    for (const call of spy.calls) {
      expect(call.observed === undefined || call.observed.length === 0).toBe(true);
      for (const range of call.result) expect(range.basis.observedHands).toBeNull();
    }

    // Contrast: the user's hint passes the snapshot.
    spy.calls.length = 0;
    recommend(userView as PlayerView, userAdviceOptions(snapshot));
    expect(spy.calls).toHaveLength(1);
    expect(spy.calls[0]?.observed?.some((o) => o.hands >= 30)).toBe(true);
  });

  it('AC#7 the golden change log lists every river spot the change moved', () => {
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
    const heading = '## Changes from TASK-17.2 (river bluff share)';
    const start = doc.indexOf(heading);
    expect(start).toBeGreaterThanOrEqual(0);
    const next = doc.indexOf('\n## ', start + heading.length);
    const section = doc.slice(start, next === -1 ? undefined : next);
    expect(section).toContain('Recommended actions changed: none.');

    const rows = section
      .split('\n')
      .filter((line) => /^\| `/.test(line))
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    const listed = new Map<string, string>();
    for (const [oldCell = '', newCell = '', reason = ''] of rows) {
      const oldId = oldCell.replace(/`/g, '');
      const newId = newCell.replace(/`/g, '');
      listed.set(oldId, newId);
      expect(ids.has(newId), newId).toBe(true);
      expect(reason.length, oldId).toBeGreaterThan(20);
      if (oldId === newId) expect(reason, oldId).toMatch(/[Ii]d kept/);
      else expect(ids.has(oldId), oldId).toBe(false);
    }
    expect(listed.get('fr-river-utg-call-aks')).toBe('fr-river-utg-call-77');
    expect(listed.get('fr-river-utg-fold-jts')).toBe('fr-river-utg-fold-jts');

    expect(spots).toHaveLength(120);
    const count = (street: string) => spots.filter((s) => s.street === street).length;
    expect([count('flop'), count('turn'), count('river')]).toEqual([45, 40, 35]);
  });
});
