import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { replayCodeFromWords, type ReplayCode } from '../../src/engine/deck';
import type { SeatNumber } from '../../src/engine/hand';
import { opponentStats } from '../../src/table/opponent-stats';
import {
  completedHand,
  countObserved,
  nextHand,
  seatSession,
  type CompletedHand,
  type ObservedCounts,
  type TableState,
} from '../../src/table/session';
import {
  handWrite,
  restoreObserved,
  restoreSession,
  type SessionRecord,
} from '../../src/table/session-record';
import { TableView } from '../../src/ui/table/Table';
import { playSession } from '../support/session-play';
import { FLOP_BET, observedStyle } from '../support/table-scenarios';

const SESSION = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-11-29T09:00:00Z');
const code = (n: number): ReplayCode => replayCodeFromWords([n, 86, 86, 86]);
const noop = (): void => undefined;

const render = (table: TableState, observed?: ObservedCounts): string =>
  renderToString(createElement(TableView, { table, onAct: noop, onLeave: noop, observed }));

describe('opponent stats', () => {
  it("panel is closed by default and the user's seat has no stats", () => {
    const counts: ObservedCounts = { 1: observedStyle(20, 5, 3), 2: observedStyle(12, 4, 2) };
    const html = render(FLOP_BET, counts);
    expect(html).toBe(render(FLOP_BET));
    const seats = /<ul aria-label="Seats"[^>]*>(.*?)<\/ul>/s.exec(html)?.[1] ?? '';
    expect(seats).not.toBe('');
    expect(seats).not.toContain('data-part="stats');
    expect(seats.match(/<button[\s>]/g)).toHaveLength(5);
    expect(
      seats.match(/<button type="button" class="seat-stats-target" aria-expanded="false">/g),
    ).toHaveLength(5);
    expect(seats).not.toContain('aria-expanded="true"');
    expect(seats).not.toContain('tabindex');

    expect(opponentStats(FLOP_BET, counts, FLOP_BET.config.userSeat)).toBeNull();
    const seated = new Set(FLOP_BET.seats.map((s) => s.seat));
    const unseated = ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as SeatNumber[]).find((s) => !seated.has(s));
    expect(unseated).toBeDefined();
    expect(opponentStats(FLOP_BET, counts, unseated as SeatNumber)).toBeNull();
    expect(opponentStats(FLOP_BET, counts, 1 as SeatNumber)?.handsText).toBe('over 20 hands');
  });

  it('postflop counts are persisted and restored with the session', () => {
    const played = playSession(seatSession(), 45, code);
    let counts: ObservedCounts = {};
    let session: SessionRecord | null = null;
    played.forEach((done, i) => {
      counts = countObserved(counts, completedHand(done) as CompletedHand);
      const completedAt = new Date(STARTED.getTime() + (i + 1) * 60_000);
      session = handWrite(
        done,
        { sessionId: SESSION, startedAt: STARTED, completedAt },
        undefined,
        counts,
      ).session;
    });
    const stored = JSON.parse(JSON.stringify(session)) as SessionRecord;
    const restored = restoreObserved(stored);
    const table = restoreSession(stored);
    const ready = nextHand(played.at(-1) as TableState);
    const bots = ready.seats.filter((s) => s.kind === 'bot');
    expect(bots.length).toBeGreaterThan(0);
    expect(
      bots.some(({ seat }) => (counts[ready.botIds[seat] as number]?.postflopCalls ?? 0) > 0),
    ).toBe(true);
    for (const { seat } of bots) {
      const id = ready.botIds[seat] as number;
      expect(restored[id]?.postflopAggressive).toBe(counts[id]?.postflopAggressive);
      expect(restored[id]?.postflopCalls).toBe(counts[id]?.postflopCalls);
      expect(opponentStats(table, restored, seat)).toEqual(opponentStats(ready, counts, seat));
    }

    const entries = stored.observed ?? [];
    expect(entries.length).toBeGreaterThan(0);
    const older = {
      ...stored,
      observed: entries.map(({ botId, hands, vpipHands, pfrHands }) => ({
        botId,
        hands,
        vpipHands,
        pfrHands,
      })),
    };
    for (const c of Object.values(restoreObserved(older))) {
      expect(c.postflopAggressive).toBe(0);
      expect(c.postflopCalls).toBe(0);
    }
    for (const bad of [-1, 2.5]) {
      const record = {
        ...stored,
        observed: entries.map((e, i) => (i === 0 ? { ...e, postflopAggressive: bad } : e)),
      };
      expect(() => restoreObserved(record)).toThrow(
        new RangeError('Invalid session record: observed[0].postflopAggressive'),
      );
    }
    const calls = {
      ...stored,
      observed: entries.map((e, i) => (i === 0 ? { ...e, postflopCalls: -1 } : e)),
    };
    expect(() => restoreObserved(calls)).toThrow(
      new RangeError('Invalid session record: observed[0].postflopCalls'),
    );
  }, 60_000);
});
