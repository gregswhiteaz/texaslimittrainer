import { describe, expect, it } from 'vitest';
import { seatSession } from '../../src/table/session';
import { sessionRecord, type SessionRecord } from '../../src/table/session-record';
import { parseSessionReport, reportView, sessionReport } from '../../src/table/session-report';

// TASK-10.12: a sit-and-go report's result is the user's finishing position (REQ-044.1).

const ENDED = new Date('2026-11-23T14:30:00Z');

/** An ended sit-and-go session record at `players` seats with `handsPlayed` and `finishingPosition`. */
function sitAndGo(players: number, handsPlayed: number, finishingPosition: number): SessionRecord {
  const started = new Date('2026-11-23T10:00:00Z');
  const record = sessionRecord(seatSession({ gameType: 'sit-and-go', players }), {
    sessionId: '0123456789abcdef0123456789abcdef',
    startedAt: started,
    updatedAt: started,
  });
  return { ...record, handsPlayed, finishingPosition };
}

describe('session report finishing position acceptance', () => {
  it('AC#1 a 3rd-of-6 sit-and-go report shows 3rd of 6 and no $ result, BB/100 or rebuys', () => {
    const report = sessionReport(sitAndGo(6, 47, 3), ENDED);
    expect(report).toMatchObject({ finishingPosition: 3, players: 6, cash: null });
    expect(parseSessionReport(report)).toBe(report);
    const { tiles } = reportView(report);
    expect(tiles).toEqual([{ key: 'finish', label: 'Result', value: '3rd of 6' }]);
    expect(tiles.map((t) => t.key)).not.toContain('result');
    expect(tiles.map((t) => t.key)).not.toContain('bb100');
    expect(tiles.map((t) => t.key)).not.toContain('rebuys');
    expect(tiles.some((t) => t.value.includes('$'))).toBe(false);
  });

  it('AC#2 a sit-and-go won at a 9-player table shows 1st of 9', () => {
    const report = sessionReport(sitAndGo(9, 120, 1), ENDED);
    expect(report).toMatchObject({ finishingPosition: 1, players: 9, cash: null });
    expect(parseSessionReport(report)).toBe(report);
    expect(reportView(report).tiles).toEqual([
      { key: 'finish', label: 'Result', value: '1st of 9' },
    ]);
  });
});
