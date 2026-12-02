import { describe, expect, it } from 'vitest';
import type { HandRecord } from '../../src/table/hand-record';
import { CASH_STAKES, type Stake } from '../../src/table/session';
import { parseSessionReport } from '../../src/table/session-report';
import type { RequestStamp } from './review-speed';
import {
  FRAME_LIMIT_MS,
  longFrames,
  SCALE_SAMPLES,
  scaleReport,
  scaleReports,
  SCREEN_SCALE_HANDS_PER_SESSION,
  SCREEN_SCALE_SESSIONS,
  screenScaleLayout,
  slowScale,
  uncontendedBots,
} from './screen-scale';
import { cashPool } from './stat-records';
import type { ScalePools } from './statistics-speed';

/** 200 times whose 190th smallest (the nearest-rank p95) is `at`. */
const timesWithP95 = (at: number): number[] => [
  ...Array<number>(189).fill(at / 2),
  at,
  ...Array<number>(10).fill(at * 10),
];

const stamp = (id: number, kind: string, postAt: number, replyAt: number | null): RequestStamp => ({
  id,
  kind,
  postAt,
  replyAt,
});

describe('screenScaleLayout', () => {
  it('seeds 500 sessions × 200 hands with the last one a paused 6-player Tough cash session', () => {
    expect([SCREEN_SCALE_SESSIONS, SCREEN_SCALE_HANDS_PER_SESSION, SCALE_SAMPLES]).toEqual([
      500, 200, 200,
    ]);
    const layout = screenScaleLayout();
    expect(layout).toHaveLength(500);
    expect(layout.reduce((sum, s) => sum + s.hands, 0)).toBe(100_000);
    expect(layout.filter((s) => s.ended)).toHaveLength(499);
    expect(layout.filter((s) => s.gameType === 'sit-and-go')).toHaveLength(124);
    for (const [s, session] of layout.entries()) {
      expect(session.players).toBe([2, 6, 10][s % 3]);
      expect(session.startedAt.toISOString()).toBe(
        new Date(Date.UTC(2026, 0, 1) + s * 6 * 3600 * 1000).toISOString(),
      );
      if (session.gameType === 'sit-and-go') {
        expect(s % 4).toBe(3);
        expect(session.finishingPosition).toBe(1 + (s % session.players));
      } else if (s < 499) {
        expect(session.lineUp).toBe(['Mixed', 'Tough', 'Soft'][Math.floor(s / 3) % 3]);
      }
    }
    expect(layout[0]?.sessionId).toBe('0'.repeat(32));
    expect(layout[499]).toEqual({
      sessionId: `${'0'.repeat(29)}1f3`,
      startedAt: new Date(Date.UTC(2026, 0, 1) + 499 * 6 * 3600 * 1000),
      players: 6,
      gameType: 'cash',
      lineUp: 'Tough',
      ended: false,
      hands: 200,
    });
  });

  it('takes a smaller per-session count and rejects one that is not an integer ≥ 1', () => {
    expect(screenScaleLayout(2).reduce((sum, s) => sum + s.hands, 0)).toBe(1000);
    expect(() => screenScaleLayout(0)).toThrow(RangeError);
    expect(() => screenScaleLayout(1.5)).toThrow(RangeError);
  });
});

/** One played hand per table size, shared by every scalePools key of that size: playing a hand per key (12)
 *  took 6.4 s on the CI runner under coverage, and a report's style counts read only the hand and user seat. */
function onePerSize(): ScalePools {
  const stake = CASH_STAKES[1] as Stake;
  const pools: Record<string, readonly HandRecord[]> = {};
  for (const players of [2, 6, 10]) {
    const pool = cashPool(stake, 1, players);
    for (const lineUp of ['Mixed', 'Tough', 'Soft'] as const) {
      pools[`cash ${players} ${lineUp}`] = pool;
    }
    pools[`sit-and-go ${players}`] = pool;
  }
  return pools;
}

it('scaleReports gives one valid stored report per ended session, in layout order', () => {
  const layout = screenScaleLayout(2);
  const reports = scaleReports(layout, onePerSize());
  expect(reports.map((r) => r.sessionId)).toEqual(layout.slice(0, 499).map((s) => s.sessionId));
  for (const report of reports) {
    expect(parseSessionReport(report)).toEqual(report);
    expect(report.handsPlayed).toBe(2);
  }
});

describe('scaleReport and slowScale', () => {
  it('print the §5 worked example and pass a p95 at the limit', () => {
    const label = 'Review panel (webkit, 100,000 hands)';
    expect(scaleReport(label, timesWithP95(84), 1000)).toBe(
      'Review panel (webkit, 100,000 hands): p95 84.00 ms over 200 samples (limit 1000 ms)',
    );
    expect(slowScale(label, timesWithP95(84), 1000)).toEqual([]);
    expect(slowScale(label, timesWithP95(1000), 1000)).toEqual([]);
    expect(slowScale(label, timesWithP95(1000.5), 1000)).toEqual([
      'Review panel (webkit, 100,000 hands): p95 1000.50 ms > 1000 ms',
    ]);
  });

  it('throw RangeError for an empty or non-finite list', () => {
    for (const bad of [[], [Number.NaN]]) {
      expect(() => scaleReport('Bot decision (chromium, 100,000 hands)', bad, 100)).toThrow(
        RangeError,
      );
      expect(() => slowScale('Bot decision (chromium, 100,000 hands)', bad, 100)).toThrow(
        RangeError,
      );
    }
  });
});

describe('uncontendedBots', () => {
  it('keeps a bot posted after every earlier request replied', () => {
    const requests = [stamp(1, 'grade', 0, 10), stamp(2, 'bot', 20, 30), stamp(3, 'bot', 30, 45)];
    expect(uncontendedBots(requests)).toEqual([requests[1], requests[2]]);
  });

  it('drops a bot posted while a grade or hint was unanswered, and one with no reply', () => {
    const requests = [
      stamp(1, 'grade', 0, 50),
      stamp(2, 'bot', 20, 70),
      stamp(3, 'hint', 100, null),
      stamp(4, 'bot', 110, 120),
      stamp(5, 'bot', 200, null),
    ];
    expect(uncontendedBots(requests)).toEqual([]);
  });

  it('drops an uncontended bot with no reply but keeps an answered one before it', () => {
    expect(uncontendedBots([stamp(1, 'grade', 0, 10), stamp(2, 'bot', 20, null)])).toEqual([]);
    const requests = [stamp(1, 'grade', 0, 10), stamp(2, 'bot', 20, 30), stamp(3, 'bot', 40, null)];
    expect(uncontendedBots(requests)).toEqual([requests[1]]);
  });
});

describe('longFrames', () => {
  it('reports a gap over the limit that overlaps an advice window', () => {
    expect(FRAME_LIMIT_MS).toBe(100);
    expect(longFrames([0, 16, 140, 156], [{ start: 20, end: 30 }])).toEqual([
      'frame gap 124.0 ms at 16.0 ms during advice window 0',
    ]);
    expect(longFrames([0, 16, 140, 156], [{ start: 150, end: 160 }])).toEqual([]);
  });

  it('passes a gap of exactly the limit', () => {
    expect(longFrames([0, 100, 116], [{ start: 10, end: 20 }])).toEqual([]);
  });
});
