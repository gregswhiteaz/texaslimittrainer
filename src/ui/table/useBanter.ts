import { useEffect, useRef, useState } from 'react';
import type { ReplayCode } from '../../engine/deck';
import type { SeatNumber } from '../../engine/hand';
import {
  BANTER_DURATION_MS,
  banterWords,
  logBanter,
  newlySeated,
  resumedLog,
  tableBanter,
  type BanterBubble,
  type BanterLog,
  type BanterWords,
} from '../../table/banter';
import type { TableState } from '../../table/session';

export interface SeatBubble {
  readonly key: string;
  readonly seat: SeatNumber;
  readonly text: string;
}

interface ShownBubble extends SeatBubble {
  /** The seat's bot when the bubble appeared: a replaced bot's bubble is dropped (A-7). */
  readonly botId: number | undefined;
  /** Fixed when the bubble appears, from the table's speed then (A-7). */
  readonly durationMs: number;
}

interface BanterState {
  /** The first rendered table of the current hand; its botIds hold for the whole hand. */
  readonly handTable: TableState | null;
  /** `${handNumber}/${replayCode}` of that hand: a pinned replay code can repeat from hand to hand. */
  readonly hand: string | null;
  /** Bots newly seated this hand (A-6): [] for the first hand rendered (a new session or a resume). */
  readonly seated: readonly SeatNumber[];
  /** Keys already shown this hand: each is shown once only. */
  readonly seen: readonly string[];
  readonly shown: readonly ShownBubble[];
  /** Every bubble shown so far (TASK-4.8 A-6): bot id → hand of its latest bubble. */
  readonly log: BanterLog;
  /** `log` as it was when this hand was first rendered: fixed for the hand, so later renders keep the prefix rule. */
  readonly handLog: BanterLog;
}

const START: BanterState = {
  handTable: null,
  hand: null,
  seated: [],
  seen: [],
  shown: [],
  log: {},
  handLog: {},
};

const bubbleKey = (hand: string, { seat, event }: BanterBubble): string =>
  `${hand}/${seat}/${event.kind}/${event.kind === 'raised' ? event.action : ''}`;

/** The bubbles to show now for `table` (A-6, A-7). words: test seam, default banterWords. resumed: every bot is
 *  quiet for the first BANTER_QUIET_HANDS hands of this mount (TASK-4.8 D-2). enabled: false shows no bubble and
 *  logs none; events seen while off never show later (TASK-12.8 A-2, A-3). */
export function useBanter(
  table: TableState,
  words: (code: ReplayCode) => BanterWords = banterWords,
  resumed = false,
  enabled = true,
): readonly SeatBubble[] {
  const [state, setState] = useState(START);
  // State changes happen while rendering (as Table's badge hand) or in the timers below.
  let next = state;
  const hand = table.hand === null ? null : `${table.handNumber}/${table.replayCode}`;
  if (hand !== null && hand !== state.hand) {
    const handLog = state.handTable === null && resumed ? resumedLog(table) : state.log;
    next = {
      handTable: table,
      hand,
      seated: state.handTable === null ? [] : newlySeated(state.handTable, table),
      seen: [],
      shown: state.shown,
      log: handLog,
      handLog,
    };
  }
  const fresh =
    hand === null
      ? []
      : tableBanter(table, next.seated, words, next.handLog)
          .map((bubble) => ({ bubble, key: bubbleKey(hand, bubble) }))
          .filter(({ key }) => !next.seen.includes(key));
  const kept = enabled ? next.shown.filter((b) => table.botIds[b.seat] === b.botId) : [];
  if (next !== state || fresh.length > 0 || kept.length !== next.shown.length) {
    let shown = kept;
    for (const { bubble, key } of enabled ? fresh : []) {
      shown = [
        ...shown.filter((b) => b.seat !== bubble.seat),
        {
          key,
          seat: bubble.seat,
          text: bubble.text,
          botId: table.botIds[bubble.seat],
          durationMs: BANTER_DURATION_MS[table.config.speed],
        },
      ];
    }
    next = {
      ...next,
      seen: [...next.seen, ...fresh.map((f) => f.key)],
      shown,
      log: enabled
        ? logBanter(
            next.log,
            table,
            fresh.map((f) => f.bubble),
          )
        : next.log,
    };
    setState(next);
  }

  // One timer per shown bubble, started once; a bubble that leaves early has its timer cleared.
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const running = timers.current;
    for (const { key, durationMs } of state.shown) {
      if (running.has(key)) continue;
      const id = setTimeout(() => {
        running.delete(key);
        setState((s) => ({ ...s, shown: s.shown.filter((b) => b.key !== key) }));
      }, durationMs);
      running.set(key, id);
    }
    for (const [key, id] of running) {
      if (!state.shown.some((b) => b.key === key)) {
        clearTimeout(id);
        running.delete(key);
      }
    }
  }, [state.shown]);
  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const id of running.values()) clearTimeout(id);
      running.clear();
    };
  }, []);
  return next.shown;
}
