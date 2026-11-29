import type { SeatNumber } from '../engine/hand';
import { STYLE_STAT_NAMES } from '../stats/healthy-ranges';
import { EMPTY_STYLE_COUNTS, formatStat, NO_STAT, styleStats } from '../stats/style-stats';
import type { ObservedCounts, TableState } from './session';

/** Fewer observed hands than this show every value as NO_STAT (REQ-031.2). */
export const MIN_OBSERVED_HANDS = 10;

/** A bot seat's observed-stats panel (TASK-3.14). */
export interface OpponentStatsView {
  readonly seat: SeatNumber;
  /** The seat's current bot name. */
  readonly name: string;
  /** Finished hands this session the seat's current bot was dealt into. */
  readonly hands: number;
  /** e.g. "VPIP 25%" or "VPIP —". */
  readonly vpip: string;
  /** e.g. "PFR 15%" or "PFR —". */
  readonly pfr: string;
  /** e.g. "Aggression 40%" or "Aggression —". */
  readonly aggression: string;
  /** "over 20 hands", "over 1 hand" or "over 0 hands". */
  readonly handsText: string;
}

/** The panel of `seat`'s current bot from `counts`, keyed by bot id; null for the user's seat or a seat not
 *  at the table. Never throws. */
export function opponentStats(
  table: TableState,
  counts: ObservedCounts,
  seat: SeatNumber,
): OpponentStatsView | null {
  const sat = table.seats.find((s) => s.seat === seat);
  if (sat === undefined || sat.kind !== 'bot') return null;
  const id = table.botIds[seat];
  const c = id === undefined ? EMPTY_STYLE_COUNTS : (counts[id] ?? EMPTY_STYLE_COUNTS);
  const stats = c.handsDealt < MIN_OBSERVED_HANDS ? null : styleStats(c);
  const line = (key: 'vpip' | 'pfr' | 'aggression'): string =>
    `${STYLE_STAT_NAMES[key]} ${stats === null ? NO_STAT : formatStat(stats[key])}`;
  return {
    seat,
    name: sat.name,
    hands: c.handsDealt,
    vpip: line('vpip'),
    pfr: line('pfr'),
    aggression: line('aggression'),
    handsText: `over ${c.handsDealt} ${c.handsDealt === 1 ? 'hand' : 'hands'}`,
  };
}
