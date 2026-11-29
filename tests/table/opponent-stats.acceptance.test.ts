import { describe, expect, it } from 'vitest';
import { replayCodeFromWords, type ReplayCode } from '../../src/engine/deck';
import type { SeatNumber } from '../../src/engine/hand';
import { STYLE_STAT_NAMES } from '../../src/stats/healthy-ranges';
import {
  addStyleCounts,
  EMPTY_STYLE_COUNTS,
  formatStat,
  handStyleCounts,
  styleStats,
  type StyleCounts,
} from '../../src/stats/style-stats';
import type { HandRecord } from '../../src/table/hand-record';
import { opponentStats } from '../../src/table/opponent-stats';
import {
  completedHand,
  countObserved,
  dealHand,
  nextHand,
  seatSession,
  type CompletedHand,
  type ObservedCounts,
  type TableState,
} from '../../src/table/session';
import { handWrite } from '../../src/table/session-record';
import { playSession } from '../support/session-play';
import { KINGS_SHOWDOWN, withFinalStacks } from '../support/table-scenarios';

const SESSION = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-11-29T09:00:00Z');
const code = (n: number): ReplayCode => replayCodeFromWords([n, 86, 86, 86]);

/** The SPEC-02 / SPEC-03 counts with `handsDealt` hands. */
const counted = (handsDealt: number): StyleCounts => ({
  ...EMPTY_STYLE_COUNTS,
  handsDealt,
  voluntary: 3,
  preflopRaised: 2,
  postflopAggressive: 2,
  postflopCalls: 2,
});

/** Ben (seat 2) is bot id 2 at KINGS_SHOWDOWN's next hand. */
const READY = nextHand(KINGS_SHOWDOWN);
const BEN = 2 as SeatNumber;

describe('opponent stats acceptance', () => {
  it('a 20-hand session shows values recomputed from its hand records over 20 hands', () => {
    const played = playSession(seatSession(), 20, code);
    let counts: ObservedCounts = {};
    const records: HandRecord[] = played.map((done, i) => {
      counts = countObserved(counts, completedHand(done) as CompletedHand);
      const completedAt = new Date(STARTED.getTime() + (i + 1) * 60_000);
      return handWrite(done, { sessionId: SESSION, startedAt: STARTED, completedAt }).record;
    });
    const ready = nextHand(played.at(-1) as TableState);
    // No bot busts in this run, so every seat still holds the bot it started with.
    expect(ready.botIds).toEqual(seatSession().botIds);
    const bots = ready.seats.filter((s) => s.kind === 'bot');
    expect(bots.length).toBe(5);
    for (const { seat } of bots) {
      const botId = ready.botIds[seat];
      let totals = EMPTY_STYLE_COUNTS;
      for (const record of records) {
        const at = record.seats.find((s) => s.botId === botId);
        if (at !== undefined) totals = addStyleCounts(totals, handStyleCounts(record, at.seat));
      }
      const stats = styleStats(totals);
      expect(opponentStats(ready, counts, seat)).toEqual({
        seat,
        name: ready.seats.find((s) => s.seat === seat)?.name,
        hands: 20,
        vpip: `${STYLE_STAT_NAMES.vpip} ${formatStat(stats.vpip)}`,
        pfr: `${STYLE_STAT_NAMES.pfr} ${formatStat(stats.pfr)}`,
        aggression: `${STYLE_STAT_NAMES.aggression} ${formatStat(stats.aggression)}`,
        handsText: 'over 20 hands',
      });
    }
  }, 60_000);

  it('nine observed hands show dashes over 9 hands', () => {
    const view = (hands: number) => opponentStats(READY, { 2: counted(hands) }, BEN);
    expect(view(9)).toEqual({
      seat: BEN,
      name: 'Ben',
      hands: 9,
      vpip: 'VPIP —',
      pfr: 'PFR —',
      aggression: 'Aggression —',
      handsText: 'over 9 hands',
    });
    expect(opponentStats(READY, {}, BEN)?.handsText).toBe('over 0 hands');
    expect(view(1)?.handsText).toBe('over 1 hand');
    expect(view(1)?.vpip).toBe('VPIP —');
  });

  it('ten observed hands show percentages', () => {
    expect(opponentStats(READY, { 2: counted(10) }, BEN)).toEqual({
      seat: BEN,
      name: 'Ben',
      hands: 10,
      vpip: 'VPIP 30%',
      pfr: 'PFR 20%',
      aggression: 'Aggression 50%',
      handsText: 'over 10 hands',
    });
  });

  it('a replacement bot shows dashes over 0 hands', () => {
    const busted = withFinalStacks([160, 222, 0, 160, 96, 165]);
    const seat = 3 as SeatNumber;
    const oldId = busted.botIds[seat] as number;
    const counts: ObservedCounts = { [oldId]: counted(25) };
    expect(opponentStats(busted, counts, seat)?.handsText).toBe('over 25 hands');
    const ready = nextHand(busted);
    expect(ready.stacks.find((s) => s.seat === seat)?.stack).toBe(160);
    const dealt = dealHand(ready, code(1));
    expect(dealt.botIds[seat]).not.toBe(oldId);
    expect(dealt.seats.find((s) => s.seat === seat)?.name).toBe('Jay');
    expect(opponentStats(dealt, counts, seat)).toEqual({
      seat,
      name: 'Jay',
      hands: 0,
      vpip: 'VPIP —',
      pfr: 'PFR —',
      aggression: 'Aggression —',
      handsText: 'over 0 hands',
    });
    expect(counts[oldId]?.handsDealt).toBe(25);
  });
});
