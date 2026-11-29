import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { ActionRecord, HandState } from '../../src/engine/hand';
import { playerView } from '../../src/engine/player-view';
import { actionLog, boardCardText, type ActionLogEntry } from '../../src/table/action-log';
import {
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
import { potTotal } from '../../src/table/table-view';
import { FLOP_BET, SCENARIO_CODE, SHOWDOWN, STORYBOARD_HISTORY } from '../support/table-scenarios';

const texts = (entries: readonly ActionLogEntry[]): string[] => entries.map((e) => e.text);
const handOf = (table: TableState): HandState => table.hand as HandState;
const viewPot = (table: TableState): number =>
  potTotal(playerView(handOf(table), table.config.userSeat));

const FLOP_BET_LOG = [
  'Ava posts small blind $2',
  'Ben posts big blind $4',
  'Cal folds',
  'Dee folds',
  'You raise to $8',
  'Eli calls $8',
  'Ava folds',
  'Ben calls $4',
  'Flop: K♠ 9♦ 4♣ (pot $26)',
  'Ben bets $4',
];

const STREETS = ['flop', 'turn', 'river'] as const;
const STREET_END = { flop: 3, turn: 4, river: 5 } as const;
const STREET_START = { flop: 0, turn: 3, river: 4 } as const;

/** The test's own wording of a record (A-1, A-3, D-3, D-4), in dollars. */
function expectedText(record: ActionRecord, name: string, allIn: boolean): string {
  const user = name === 'You';
  const amount = `$${record.type.endsWith('blind') ? record.added : record.amount}`;
  const words: Record<ActionRecord['type'], string> = {
    'small-blind': `${user ? 'post' : 'posts'} small blind ${amount}`,
    'big-blind': `${user ? 'post' : 'posts'} big blind ${amount}`,
    fold: user ? 'fold' : 'folds',
    check: user ? 'check' : 'checks',
    call: `${user ? 'call' : 'calls'} ${amount}`,
    bet: `${user ? 'bet' : 'bets'} ${amount}`,
    raise: `${user ? 'raise' : 'raises'} to ${amount}`,
  };
  return `${name} ${words[record.type]}${allIn ? ' all-in' : ''}`;
}

describe('action log acceptance', () => {
  it("storyboard hand 133 logs every action up to Ben's flop bet in order", () => {
    expect(FLOP_BET.handNumber).toBe(133);
    expect(texts(actionLog(FLOP_BET))).toEqual(FLOP_BET_LOG);
    for (let i = 1; i < STORYBOARD_HISTORY.length; i++) {
      const before = texts(actionLog(STORYBOARD_HISTORY[i - 1] as TableState));
      const after = texts(actionLog(STORYBOARD_HISTORY[i] as TableState));
      expect(after.length).toBeGreaterThan(before.length);
      expect(after.slice(0, before.length)).toEqual(before);
    }
  });

  it('flop turn and river entries show their cards and the pot between streets', () => {
    const log = actionLog(SHOWDOWN);
    expect(texts(log)).toEqual([
      ...FLOP_BET_LOG,
      'You call $4',
      'Eli calls $4',
      'Turn: 2♥ (pot $38)',
      'Ben checks',
      'You bet $8',
      'Eli folds',
      'Ben calls $8',
      'River: 7♣ (pot $54)',
      'Ben checks',
      'You check',
    ]);
    const streets = [8, 12, 17].map((index) => log[index]);
    expect(streets.map((e) => e?.kind === 'street' && e.street)).toEqual(STREETS);
    STREETS.forEach((street, i) => {
      const entry = streets[i] as Extract<ActionLogEntry, { kind: 'street' }>;
      expect(entry.cards).toHaveLength([3, 1, 1][i] as number);
      expect(entry.pot).toBe([26, 38, 54][i]);
      const first = STORYBOARD_HISTORY.find(
        (t) => handOf(t).board.length === STREET_END[street],
      ) as TableState;
      expect(entry.pot).toBe(viewPot(first));
    });
  });

  it('1,000 seeded rapid hands log exactly the engine history with one entry per dealt street', () => {
    let table = seatSession();
    expect(table.config.speed).toBe('rapid');
    const seen = { allIn: 0, returned: 0, runout: 0 };
    for (let i = 1; i <= 1000; i++) {
      table = dealHand(table, replayCodeFromWords([0x4a110c, 1, 2, i]));
      const pots = new Map<string, number>();
      const record = (): void => {
        const hand = handOf(table);
        if (hand.result !== null) return;
        for (const street of STREETS) {
          if (hand.board.length >= STREET_END[street] && !pots.has(street))
            pots.set(street, viewPot(table));
        }
      };
      record();
      for (let step = nextStep(table); step === 'bot' || step === 'user'; step = nextStep(table)) {
        if (step === 'bot') {
          table = stepBot(table);
        } else {
          const legal = userActions(table);
          const action = (['check', 'call', 'fold'] as const)
            .map((type) => legal.find((a) => a.type === type))
            .find((a) => a !== undefined);
          if (action === undefined) throw new Error('No check, call or fold');
          table = applyUserAction(table, action);
        }
        record();
      }

      const hand = handOf(table);
      const log = actionLog(table);
      const actions = log.filter((e) => e.kind === 'action');
      // (a) the engine's records in order and amount; blinds show the chips posted.
      expect(actions.map(({ seat, type, amount }) => ({ seat, type, amount }))).toEqual(
        hand.actions.map((a) => ({
          seat: a.seat,
          type: a.type,
          amount: a.type.endsWith('blind') ? a.added : a.amount,
        })),
      );
      // (b) the wording, with " all-in" when the record left the seat's stack at 0.
      const stacks = new Map(hand.players.map((p) => [p.seat, p.startingStack]));
      hand.actions.forEach((a, k) => {
        const left = (stacks.get(a.seat) as number) - a.added;
        stacks.set(a.seat, left);
        const name = table.seats.find((s) => s.seat === a.seat)?.name as string;
        expect(actions[k]?.text).toBe(expectedText(a, name, a.added > 0 && left === 0));
        if (a.added > 0 && left === 0) seen.allIn++;
      });
      // (c) one street entry per dealt street, with its board slice.
      const streets = log.filter((e) => e.kind === 'street');
      const dealt = STREETS.filter((street) => hand.board.length >= STREET_END[street]);
      expect(streets.map((e) => e.street)).toEqual(dealt);
      for (const entry of streets) {
        expect(entry.cards).toEqual(
          hand.board.slice(STREET_START[entry.street], STREET_END[entry.street]),
        );
        // (d) right before the street's first record, or after the last record.
        const at = log.indexOf(entry);
        const first = hand.actions.findIndex((a) => a.street === entry.street);
        if (first >= 0) expect(log[at + 1]).toBe(actions[first]);
        else expect(log.slice(at).every((e) => e.kind === 'street')).toBe(true);
        // (e) the felt's pot then, or for a street dealt in the final step the whole pot awarded.
        const pot = pots.get(entry.street);
        if (pot !== undefined) {
          expect(entry.pot).toBe(pot);
        } else {
          seen.runout++;
          const awarded = hand.result?.awards.reduce((sum, award) => sum + award.amount, 0);
          expect(entry.pot).toBe(awarded);
        }
      }
      if (hand.result?.returned !== undefined) seen.returned++;
      // SPEC-07: every card token in the log is one of this hand's board cards.
      const board = hand.board.map(boardCardText);
      const tokens = texts(log).flatMap((text) => text.match(/(10|[2-9JQKA])[♣♦♥♠]/g) ?? []);
      expect(tokens.filter((token) => !board.includes(token))).toEqual([]);

      table = nextHand(table);
      if (userBusted(table)) table = rebuy(table);
    }
    // (f)
    expect(seen.allIn).toBeGreaterThan(0);
    expect(seen.returned).toBeGreaterThan(0);
    expect(seen.runout).toBeGreaterThan(0);
  }, 30_000);

  it('hand 134 starts with an empty log holding only its own blind posts', () => {
    expect(actionLog(SHOWDOWN)).toHaveLength(20);
    const between = nextHand(SHOWDOWN);
    expect(actionLog(between)).toEqual([]);
    const next = dealHand(between, SCENARIO_CODE);
    expect(next.handNumber).toBe(134);
    const hand = handOf(next);
    expect(hand.board).toHaveLength(0);
    const log = texts(actionLog(next));
    expect(log).toHaveLength(hand.actions.length);
    expect(log).toEqual(['Ben posts small blind $2', 'Cal posts big blind $4']);
    const old = texts(actionLog(SHOWDOWN));
    expect(log.filter((text) => old.includes(text))).toEqual([]);
    expect(log.join(' ')).not.toMatch(
      new RegExp(handOf(SHOWDOWN).board.map(boardCardText).join('|')),
    );
  });
});
