import { describe, expect, it } from 'vitest';
import { parseCard } from '../../src/engine/cards';
import { replayCodeFromWords } from '../../src/engine/deck';
import { createHand, type HandState } from '../../src/engine/hand';
import {
  actionLog,
  boardCardText,
  logEntries,
  type ActionLogEntry,
  type PublicHandHistory,
} from '../../src/table/action-log';
import {
  DEFAULT_SEATS,
  applyUserAction,
  dealHand,
  nextHand,
  nextStep,
  rebuy,
  seatSession,
  stepBot,
  userActions,
  userBusted,
  type TableState,
} from '../../src/table/session';
import {
  REVIEW_DEE_MUCKS,
  SHOWDOWN,
  SIT_AND_GO_DEALT,
  fixedDeck,
  play,
} from '../support/table-scenarios';

const texts = (entries: readonly ActionLogEntry[]): string[] => entries.map((e) => e.text);

/** Default six seats (button 6) with `stacks` (ascending seat order), dealt from fixedDeck({}), after each of
 *  `moves` in turn: the first state is the deal. */
function statesOf(stacks: readonly number[], moves: string): TableState[] {
  const session = seatSession();
  const seats = stacks.map((stack, i) => ({ seat: i + 1, stack }));
  let table: TableState = {
    ...session,
    stacks: seats,
    hand: createHand({ stakes: session.stakes, seats, button: 6, deck: fixedDeck({}) }),
  };
  const states = [table];
  for (const move of moves === '' ? [] : moves.split(' ')) {
    table = { ...table, hand: play(table.hand as HandState, move) };
    states.push(table);
  }
  return states;
}

const ALL_IN_MOVES =
  '3:fold 4:call 5:call 6:fold 1:call 2:check 1:check 2:bet 4:raise 5:call 1:fold 2:call 2:check 4:check 2:check 4:check';
const ALL_IN_STACKS = [160, 160, 160, 160, 7, 160];
const RUNOUT_MOVES = '3:fold 4:fold 5:call 6:fold 1:fold 2:check 2:bet 5:call';
const RUNOUT_STACKS = [160, 160, 160, 160, 6, 160];

const CARD_TOKEN = /(10|[2-9JQKA])[♣♦♥♠]/g;

/** Every card token in the log's texts is a card of the hand's board. */
function expectOnlyBoardCards(table: TableState): void {
  const board = (table.hand as HandState).board.map(boardCardText);
  const tokens = texts(actionLog(table)).flatMap((text) => text.match(CARD_TOKEN) ?? []);
  expect(tokens.filter((token) => !board.includes(token))).toEqual([]);
}

describe('action log formatter', () => {
  it('a scripted hand logs a check, bet, call, raise, fold and call all-in with exact amounts', () => {
    const states = statesOf(ALL_IN_STACKS, ALL_IN_MOVES);
    for (let i = 1; i < states.length; i++) {
      const before = texts(actionLog(states[i - 1] as TableState));
      const after = actionLog(states[i] as TableState);
      expect(texts(after).slice(0, before.length)).toEqual(before);
      const [entry, ...streets] = after.slice(before.length);
      const hand = (states[i] as TableState).hand as HandState;
      const record = hand.actions.at(-1);
      expect(entry).toMatchObject({ kind: 'action', seat: record?.seat, type: record?.type });
      const dealt = (state: TableState): number =>
        [0, 0, 0, 1, 2, 3][(state.hand as HandState).board.length] ?? 0;
      expect(streets.map((e) => e.kind)).toEqual(
        Array(dealt(states[i] as TableState) - dealt(states[i - 1] as TableState)).fill('street'),
      );
    }
    const log = actionLog(states.at(-1) as TableState);
    expect(texts(log)).toEqual([
      'Ava posts small blind $2',
      'Ben posts big blind $4',
      'Cal folds',
      'Dee calls $4',
      'You call $4',
      'Eli folds',
      'Ava calls $2',
      'Ben checks',
      'Flop: 5♦ 5♥ 5♠ (pot $16)',
      'Ava checks',
      'Ben bets $4',
      'Dee raises to $8',
      'You call $3 all-in',
      'Ava folds',
      'Ben calls $4',
      'Turn: 6♦ (pot $35)',
      'Ben checks',
      'Dee checks',
      'River: 6♠ (pot $35)',
      'Ben checks',
      'Dee checks',
    ]);
    expect(log.filter((e) => e.kind === 'action' && e.allIn).map((e) => e.text)).toEqual([
      'You call $3 all-in',
    ]);
    const raise = log.find((e) => e.text === 'Dee raises to $8');
    expect(raise).toMatchObject({ kind: 'action', seat: 4, type: 'raise', amount: 8 });

    const final = (states.at(-1) as TableState).hand as HandState;
    const seats = DEFAULT_SEATS.map((s) => ({
      seat: s.seat,
      name: s.name,
      isUser: s.kind === 'user',
    }));
    const chipsLog = texts(logEntries(final, seats, 'chips'));
    expect(chipsLog).toContain('Dee raises to 8');
    expect(chipsLog).toContain('You call 3 all-in');
  });

  it('runouts subtract the returned bet, short blinds show chips posted, tens read 10', () => {
    const runout = statesOf(RUNOUT_STACKS, RUNOUT_MOVES).at(-1) as TableState;
    expect((runout.hand as HandState).result?.returned).toEqual({ seat: 2, amount: 2 });
    expect(texts(actionLog(runout)).slice(-5)).toEqual([
      'Flop: 5♦ 5♥ 5♠ (pot $10)',
      'Ben bets $4',
      'You call $2 all-in',
      'Turn: 6♦ (pot $14)',
      'River: 6♠ (pot $14)',
    ]);

    const short = statesOf([1, 160, 160, 160, 160, 160], '3:fold 4:fold 5:fold 6:fold').at(
      -1,
    ) as TableState;
    const hand = short.hand as HandState;
    const log = actionLog(short);
    expect(log[0]).toEqual({
      kind: 'action',
      seat: 1,
      type: 'small-blind',
      amount: 1,
      allIn: true,
      text: 'Ava posts small blind $1 all-in',
    });
    const streets = log.filter((e) => e.kind === 'street');
    expect(streets.map((e) => e.street)).toEqual(
      (['flop', 'turn', 'river'] as const).slice(0, [0, 0, 0, 1, 2, 3][hand.board.length]),
    );
    expect(hand.board.length).toBeGreaterThan(0);
    const put = hand.actions.reduce((sum, a) => sum + a.added, 0);
    for (const street of streets) {
      expect(street.pot).toBe(put - (hand.result?.returned?.amount ?? 0));
    }

    expect(boardCardText(parseCard('Th'))).toBe('10♥');
    expect(boardCardText(parseCard('As'))).toBe('A♠');
  });

  it('the log never shows a hole card, only board cards', () => {
    expectOnlyBoardCards(REVIEW_DEE_MUCKS);
    expectOnlyBoardCards(SHOWDOWN);
    expect(texts(actionLog(SHOWDOWN)).join(' ')).not.toMatch(/A♥|9♠/);

    // A 50-hand sample of the SPEC-04 run (the user checks, else calls, else folds); the full 1,000-hand scan
    // runs in the SPEC-04 acceptance loop.
    const seen = { fold: 0, muck: 0, showdown: 0 };
    let table = seatSession();
    for (let i = 1; i <= 50; i++) {
      table = dealHand(table, replayCodeFromWords([0x4a110c, 1, 2, i]));
      for (let step = nextStep(table); step === 'bot' || step === 'user'; step = nextStep(table)) {
        if (step === 'bot') {
          table = stepBot(table);
          continue;
        }
        const legal = userActions(table);
        const action = (['check', 'call', 'fold'] as const)
          .map((type) => legal.find((a) => a.type === type))
          .find((a) => a !== undefined);
        if (action === undefined) throw new Error('No check, call or fold');
        table = applyUserAction(table, action);
      }
      expectOnlyBoardCards(table);
      const hand = table.hand as HandState;
      const folds = hand.actions.filter((a) => a.type === 'fold').length;
      if (folds > 0) seen.fold++;
      if (hand.result?.endedBy === 'showdown') {
        seen.showdown++;
        if (hand.result.showdown.length < hand.players.length - folds) seen.muck++;
      }
      table = nextHand(table);
      if (userBusted(table)) table = rebuy(table);
    }
    expect(seen.fold).toBeGreaterThan(0);
    expect(seen.muck).toBeGreaterThan(0);
    expect(seen.showdown).toBeGreaterThan(0);

    const history: PublicHandHistory = { actions: [], board: [], players: [] };
    // @ts-expect-error The formatter takes no hole cards (D-1).
    logEntries({ ...history, holeCards: [] }, [], 'dollars');
  });

  it('sit-and-go entries use plain chips and cash amounts are grouped', () => {
    const log = texts(actionLog(SIT_AND_GO_DEALT));
    expect(log.slice(0, 2)).toEqual(['Ava posts small blind 10', 'Ben posts big blind 20']);
    expect(log.join(' ')).not.toContain('$');

    const history: PublicHandHistory = {
      actions: [
        { street: 'preflop', seat: 1, type: 'bet', amount: 620, added: 620 },
        { street: 'preflop', seat: 2, type: 'call', amount: 620, added: 620 },
      ],
      board: ['Ks', '9d', '4c'].map(parseCard),
      players: [
        { seat: 1, startingStack: 5000 },
        { seat: 2, startingStack: 5000 },
      ],
    };
    const seats = [
      { seat: 1, name: 'Ava', isUser: false },
      { seat: 2, name: 'You', isUser: true },
    ];
    expect(texts(logEntries(history, seats, 'dollars'))).toEqual([
      'Ava bets $620',
      'You call $620',
      'Flop: K♠ 9♦ 4♣ (pot $1,240)',
    ]);
    expect(() => logEntries(history, seats.slice(0, 1), 'dollars')).toThrow(
      new RangeError('Seat 2 has no name'),
    );
  });
});
