import { cardRank, cardSuit, type Card } from '../engine/cards';
import type { ActionRecord, SeatNumber } from '../engine/hand';
import { playerView } from '../engine/player-view';
import { amountText, amountUnit, type AmountUnit } from './money';
import type { TableState } from './session';

type LogStreet = 'flop' | 'turn' | 'river';

export type ActionLogEntry =
  | {
      readonly kind: 'action';
      readonly seat: SeatNumber;
      readonly type: ActionRecord['type'];
      readonly amount: number;
      readonly allIn: boolean;
      readonly text: string;
    }
  | {
      readonly kind: 'street';
      readonly street: LogStreet;
      readonly cards: readonly Card[];
      readonly pot: number;
      readonly text: string;
    };

/** Public facts only: no hole cards, no deck (D-1). */
export interface PublicHandHistory {
  readonly actions: readonly ActionRecord[];
  readonly board: readonly Card[];
  readonly players: readonly { readonly seat: SeatNumber; readonly startingStack: number }[];
  readonly returned?: { readonly seat: SeatNumber; readonly amount: number };
}

export interface LogSeat {
  readonly seat: SeatNumber;
  readonly name: string;
  readonly isUser: boolean;
}

const RANK_TEXT = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUIT_TEXT = ['♣', '♦', '♥', '♠'];

/** 'K♠', '10♥' (A-2). */
export function boardCardText(card: Card): string {
  return `${RANK_TEXT[cardRank(card)] ?? ''}${SUIT_TEXT[cardSuit(card)] ?? ''}`;
}

const STREET_ORDER: readonly ActionRecord['street'][] = ['preflop', 'flop', 'turn', 'river'];
const STREETS: readonly { street: LogStreet; label: string; from: number; to: number }[] = [
  { street: 'flop', label: 'Flop', from: 0, to: 3 },
  { street: 'turn', label: 'Turn', from: 3, to: 4 },
  { street: 'river', label: 'River', from: 4, to: 5 },
];

/** "{verb for a bot}" / "{verb for You}" and whether the amount follows (A-1, D-4). */
const VERBS: Record<ActionRecord['type'], { bot: string; user: string; amount: boolean }> = {
  'small-blind': { bot: 'posts small blind', user: 'post small blind', amount: true },
  'big-blind': { bot: 'posts big blind', user: 'post big blind', amount: true },
  fold: { bot: 'folds', user: 'fold', amount: false },
  check: { bot: 'checks', user: 'check', amount: false },
  call: { bot: 'calls', user: 'call', amount: true },
  bet: { bot: 'bets', user: 'bet', amount: true },
  raise: { bot: 'raises to', user: 'raise to', amount: true },
};

/** Every action of the hand in order, with one entry per dealt street just before that street's first action
 *  (or after the last action for a runout). Throws RangeError for a seat missing from `seats`. */
export function logEntries(
  history: PublicHandHistory,
  seats: readonly LogSeat[],
  unit: AmountUnit,
): ActionLogEntry[] {
  const { actions, board, returned } = history;
  const stacks = new Map(history.players.map((p) => [p.seat, p.startingStack]));
  const entries: ActionLogEntry[] = [];
  let emitted = 0;
  const emitStreetsTo = (last: number): void => {
    for (; emitted < last; emitted++) {
      const { street, label, from, to } = STREETS[emitted] as (typeof STREETS)[number];
      if (board.length < to) return;
      const later = actions.some((a) => STREET_ORDER.indexOf(a.street) > emitted);
      const before = actions
        .filter((a) => STREET_ORDER.indexOf(a.street) <= emitted)
        .reduce((sum, a) => sum + a.added, 0);
      // A-4: streets dealt with no more betting come after the uncalled bet was given back.
      const pot = before - (returned !== undefined && !later ? returned.amount : 0);
      const cards = board.slice(from, to);
      entries.push({
        kind: 'street',
        street,
        cards,
        pot,
        text: `${label}: ${cards.map(boardCardText).join(' ')} (pot ${amountText(pot, unit)})`,
      });
    }
  };
  for (const record of actions) {
    emitStreetsTo(STREET_ORDER.indexOf(record.street));
    const seat = seats.find((s) => s.seat === record.seat);
    if (seat === undefined) throw new RangeError(`Seat ${record.seat} has no name`);
    const stack = (stacks.get(record.seat) ?? 0) - record.added;
    stacks.set(record.seat, stack);
    const allIn = record.added > 0 && stack === 0;
    const blind = record.type === 'small-blind' || record.type === 'big-blind';
    const amount = blind ? record.added : record.amount;
    const verb = VERBS[record.type];
    const text = [
      seat.isUser ? 'You' : seat.name,
      seat.isUser ? verb.user : verb.bot,
      ...(verb.amount ? [amountText(amount, unit)] : []),
      ...(allIn ? ['all-in'] : []),
    ].join(' ');
    entries.push({ kind: 'action', seat: record.seat, type: record.type, amount, allIn, text });
  }
  emitStreetsTo(STREETS.length);
  return entries;
}

/** The current hand's log from the user's public view; [] between hands. */
export function actionLog(table: TableState): ActionLogEntry[] {
  const { hand } = table;
  if (hand === null) return [];
  const view = playerView(hand, table.config.userSeat);
  const returned = hand.result?.returned;
  return logEntries(
    {
      actions: view.actions,
      board: view.board,
      players: view.players,
      ...(returned === undefined
        ? {}
        : { returned: { seat: returned.seat, amount: returned.amount } }),
    },
    table.seats.map((s) => ({ seat: s.seat, name: s.name, isUser: s.kind === 'user' })),
    amountUnit(table.config),
  );
}
