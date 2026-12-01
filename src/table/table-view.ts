import type { Card } from '../engine/cards';
import type { ActionRecord, SeatNumber, Street } from '../engine/hand';
import { playerView, type PlayerView } from '../engine/player-view';
import { handsToNextLevel, SIT_AND_GO_LEVELS, sitAndGoLevel } from '../engine/sit-and-go';
import {
  handStakes,
  sitAndGoEmptySeat,
  type BotStyle,
  type GameType,
  type SessionConfig,
  type TableState,
} from './session';
import { chipStack, type ChipColour } from './chips';
import { amountText, amountUnit, type AmountUnit } from './money';
import type { SessionRecord } from './session-record';

export interface SeatView {
  readonly seat: SeatNumber;
  readonly name: string;
  readonly isUser: boolean;
  /** Null for the user. */
  readonly style: BotStyle | null;
  /** Chips behind. */
  readonly stack: number;
  /** streetContribution; 0 before the deal. */
  readonly streetAmount: number;
  /** D-1: the chip stack shown beside the street amount; [] when it is 0. */
  readonly chips: readonly ChipColour[];
  /** Action-line text; null = no line. */
  readonly action: string | null;
  /** Bot only: hand dealt and not folded. */
  readonly holdsCards: boolean;
  readonly isButton: boolean;
  readonly toAct: boolean;
  /** User only (A-2). */
  readonly position: string | null;
  /** User only, after the deal. */
  readonly holeCards: readonly [Card, Card] | null;
  /** Null for the user (bottom centre); else percentages inside the table ring. */
  readonly slot: { readonly left: number; readonly top: number } | null;
  /** The side of the seat box, facing the felt, where its bet chips show. */
  readonly betSide: BetSide;
  /** Sit-and-go bot seat whose bot has busted (sitAndGoEmptySeat): no name, style, stack or cards (TASK-5.2
   *  A-2). Absent otherwise. */
  readonly empty?: true;
}
export interface PotLineView {
  /** Index into PlayerView.pots (0 = main pot). */
  readonly pot: number;
  /** "Main pot" | "Side pot" | "Side pot 1", "Side pot 2", … (Q-1). */
  readonly label: string;
  readonly amount: number;
  /** Label and amount, e.g. "Main pot $60" (cash) or "Main pot 60" (sit-and-go). */
  readonly text: string;
}
export interface TableViewModel {
  /** "Cash · 6 players · $4/$8 · Hand #1"; "Sit-and-go · 6 players · Level 3 · 40/80 · 7 hands to next level · Hand #24" */
  readonly header: string;
  /** Bots ascending by seat, then the user. */
  readonly seats: readonly SeatView[];
  readonly board: readonly Card[];
  /** 5 - board.length */
  readonly placeholders: number;
  /** A-4 */
  readonly pot: number;
  /** REQ-021.5: one line per pot while side pots exist; [] = show the single `pot` total. */
  readonly pots: readonly PotLineView[];
  readonly street: Street | null;
  readonly actionCount: number;
  readonly handOver: boolean;
  /** Chips for a sit-and-go, else dollars (D-2). */
  readonly unit: AmountUnit;
}

export const GAME_LABEL: Record<GameType, string> = { cash: 'Cash', 'sit-and-go': 'Sit-and-go' };

/** "$4/$8" for cash; plain chips such as "20/40" for a sit-and-go at hand `handNumber`'s level (REQ-008.7, D-2). */
export function limitsText(config: SessionConfig, handNumber = 1): string {
  const { smallBet, bigBet } = handStakes(config, handNumber);
  const unit = amountUnit(config);
  return `${amountText(smallBet, unit)}/${amountText(bigBet, unit)}`;
}

export function headerText(config: SessionConfig, handNumber: number): string {
  const limits = limitsText(config, handNumber);
  if (config.gameType === 'cash') {
    return `${GAME_LABEL.cash} · ${config.players} players · ${limits} · Hand #${handNumber}`;
  }
  const level = sitAndGoLevel(handNumber);
  const remaining = handsToNextLevel(handNumber);
  const segments = [
    GAME_LABEL[config.gameType],
    `${config.players} players`,
    level === SIT_AND_GO_LEVELS.length ? `Level ${level} (final)` : `Level ${level}`,
    limits,
  ];
  if (remaining !== null) {
    segments.push(remaining === 1 ? '1 hand to next level' : `${remaining} hands to next level`);
  }
  segments.push(`Hand #${handNumber}`);
  return segments.join(' · ');
}

/**
 * Home's Resume subtitle: "Cash · 6 players · $4/$8 · 132 hands · paused";
 * "Sit-and-go · 6 players · Level 3 · 24 hands · paused" (REQ-002.6, level of the next hand); "1 hand" for one.
 */
export function resumeSummary(record: SessionRecord): string {
  const { config, handsPlayed } = record;
  const hands = handsPlayed === 1 ? '1 hand' : `${handsPlayed} hands`;
  const stake =
    config.gameType === 'cash'
      ? limitsText(config, handsPlayed + 1)
      : `Level ${sitAndGoLevel(handsPlayed + 1)}`;
  return `${GAME_LABEL[config.gameType]} · ${config.players} players · ${stake} · ${hands} · paused`;
}

/** Past-tense text of one action record (D-3/Q-2). */
export function lastActionText(record: ActionRecord, unit: AmountUnit = 'dollars'): string {
  switch (record.type) {
    case 'small-blind':
      return `Small blind ${amountText(record.amount, unit)}`;
    case 'big-blind':
      return `Big blind ${amountText(record.amount, unit)}`;
    case 'fold':
      return 'Folded';
    case 'check':
      return 'Checked';
    case 'call':
      return `Called ${amountText(record.amount, unit)}`;
    case 'bet':
      return `Bet ${amountText(record.amount, unit)}`;
    case 'raise':
      return `Raised to ${amountText(record.amount, unit)}`;
  }
}

function indexAt(seat: SeatNumber, seats: readonly SeatNumber[]): number {
  const index = seats.indexOf(seat);
  if (index < 0) throw new RangeError(`Seat ${seat} is not at the table`);
  return index;
}

/** Position name of `seat` (A-2); `seats` ascending. Heads-up the button is the small blind (TASK-2.2 D-3). */
export function positionName(
  seat: SeatNumber,
  seats: readonly SeatNumber[],
  button: SeatNumber,
): string {
  indexAt(seat, seats);
  const b = indexAt(button, seats);
  if (seats.length === 2) return seat === button ? 'Small blind' : 'Big blind';
  // Clockwise from the small blind; the button is last.
  const order = [...seats.slice(b + 1), ...seats.slice(0, b + 1)];
  const n = order.length;
  const names = new Map<SeatNumber, string>();
  const name = (index: number, text: string): void => {
    const s = order[index];
    if (s !== undefined && !names.has(s)) names.set(s, text);
  };
  name(n - 1, 'Button');
  name(0, 'Small blind');
  name(1, 'Big blind');
  name(n - 2, 'Cutoff');
  name(n - 3, 'Hijack');
  let early = 0;
  for (let i = 2; i < n; i++) {
    name(i, early === 0 ? 'Under the gun' : `Under the gun +${early}`);
    early++;
  }
  return names.get(seat) as string;
}

/** 0 = the user; k = k-th seat clockwise after the user in ascending seat order. */
export function seatSlot(
  seat: SeatNumber,
  seats: readonly SeatNumber[],
  userSeat: SeatNumber,
): number {
  const n = seats.length;
  return (indexAt(seat, seats) - indexAt(userSeat, seats) + n) % n;
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Slot angles (degrees clockwise from the bottom) for 8-10 seats: a wider gap beside the user's seat and tighter
 *  spacing near the top, so seats at their styles.css size caps stay clear of each other in the 832 x 504 ring. */
const CROWDED_SLOT_ANGLES: Readonly<Record<number, readonly number[]>> = {
  8: [74, 106, 138, 180, 222, 254, 286],
  9: [52, 80, 106, 136, 224, 254, 280, 308],
  10: [52, 80, 106, 136, 180, 224, 254, 280, 308],
};
/** Lowest `top` (%) for a crowded table's top seat, keeping it clear of the header bar. */
const CROWDED_MIN_TOP = 10;

/** Centre of slot `slot` of `count` on an ellipse; slot 0 is the bottom, then clockwise on screen. */
export function slotPosition(slot: number, count: number): { left: number; top: number } {
  const crowded = slot > 0 ? CROWDED_SLOT_ANGLES[count]?.[slot - 1] : undefined;
  const angle = (((crowded ?? (slot * 360) / count) + 90) * Math.PI) / 180;
  const top = 50 + 42 * Math.sin(angle);
  return {
    left: round1(50 + 40 * Math.cos(angle)),
    top: round1(crowded === undefined ? top : Math.max(CROWDED_MIN_TOP, top)),
  };
}

export type BetSide = 'above' | 'below' | 'left' | 'right';

/** A-2: the side of slot `slot` (0 = the user) of `count` seats that faces the felt. */
export function betSide(slot: number, count: number): BetSide {
  if (slot === 0) return 'above';
  const { left, top } = slotPosition(slot, count);
  if (top < 15) return 'below';
  return left < 50 ? 'right' : 'left';
}

/** Collected pots plus this street's bets (A-4). */
export function potTotal(view: PlayerView | null): number {
  if (view === null) return 0;
  const pots = view.pots.reduce((sum, pot) => sum + pot.amount, 0);
  return view.players.reduce((sum, p) => sum + p.streetContribution, pots);
}

/** Pot labels for `count` pots: index 0 "Main pot"; one side pot "Side pot"; several "Side pot k". */
export function potLabel(index: number, count: number): string {
  if (index === 0) return 'Main pot';
  return count === 2 ? 'Side pot' : `Side pot ${index}`;
}

/** [] unless view has ≥ 2 pots and the hand is not over (A-1, A-2); street bets go to the last line (D-3). */
export function potLines(
  view: PlayerView | null,
  handOver: boolean,
  unit: AmountUnit = 'dollars',
): PotLineView[] {
  if (view === null || handOver || view.pots.length < 2) return [];
  const bets = view.players.reduce((sum, p) => sum + p.streetContribution, 0);
  const last = view.pots.length - 1;
  return view.pots.map((pot, k): PotLineView => {
    const label = potLabel(k, view.pots.length);
    const amount = pot.amount + (k === last ? bets : 0);
    return { pot: k, label, amount, text: `${label} ${amountText(amount, unit)}` };
  });
}

function actionLine(
  view: PlayerView,
  seat: SeatNumber,
  handOver: boolean,
  unit: AmountUnit,
): string | null {
  if (view.players.find((p) => p.seat === seat)?.folded === true) return 'Folded';
  const line = view.street === 'showdown' ? 'river' : view.street;
  const last = view.actions.filter((a) => a.seat === seat && a.street === line).at(-1);
  if (last !== undefined) return lastActionText(last, unit);
  if (handOver || view.toAct === seat) return null;
  return 'Waiting';
}

/** The table as the user may see it. Reads the hand only through the user's PlayerView (D-1). */
export function tableView(table: TableState): TableViewModel {
  const { config } = table;
  const unit = amountUnit(config);
  const view = table.hand === null ? null : playerView(table.hand, config.userSeat);
  const handOver = view !== null && view.toAct === null;
  const button = view?.button ?? table.button;
  // Slots count every seat so none moves when a bot busts; position names count only the seats in play (A-3).
  const slotSeats = config.seats.map((s) => s.seat);
  const positionSeats =
    view?.players.map((p) => p.seat) ??
    table.seats.filter((s) => !sitAndGoEmptySeat(table, s.seat)).map((s) => s.seat);
  const position =
    positionSeats.length >= 2 && positionSeats.includes(button)
      ? positionName(config.userSeat, positionSeats, button)
      : null;
  const ordered = [
    ...table.seats.filter((s) => s.kind === 'bot'),
    ...table.seats.filter((s) => s.kind === 'user'),
  ];
  const stackBefore = (seat: SeatNumber): number => {
    const entry = table.stacks.find((p) => p.seat === seat);
    if (entry === undefined) throw new RangeError(`Seat ${seat} has no stack`);
    return entry.stack;
  };

  const seats = ordered.map((s): SeatView => {
    const isUser = s.kind === 'user';
    // A-2: an empty seat shows no name, style, stack (its stack before the deal is 0) or cards.
    const empty = sitAndGoEmptySeat(table, s.seat);
    const player = view?.players.find((p) => p.seat === s.seat);
    const streetAmount = player?.streetContribution ?? 0;
    const slot = seatSlot(s.seat, slotSeats, config.userSeat);
    return {
      seat: s.seat,
      name: empty ? '' : s.name,
      isUser,
      style: isUser || empty ? null : s.style,
      stack: player === undefined ? stackBefore(s.seat) : player.stack,
      streetAmount,
      chips: chipStack(streetAmount, table.stakes.smallBet, table.stakes.bigBet),
      action: view === null || empty ? null : actionLine(view, s.seat, handOver, unit),
      holdsCards: !isUser && player !== undefined && !player.folded,
      isButton: !empty && s.seat === button,
      toAct: view !== null && view.toAct === s.seat,
      position: isUser ? position : null,
      holeCards: isUser && view !== null ? view.holeCards : null,
      slot: isUser ? null : slotPosition(slot, slotSeats.length),
      betSide: betSide(slot, slotSeats.length),
      ...(empty ? { empty: true } : {}),
    };
  });

  const board = view?.board ?? [];
  return {
    header: headerText(config, table.handNumber),
    seats,
    board,
    placeholders: 5 - board.length,
    pot: potTotal(view),
    pots: potLines(view, handOver, unit),
    street: view?.street ?? null,
    actionCount: view?.actions.length ?? 0,
    handOver,
    unit,
  };
}
