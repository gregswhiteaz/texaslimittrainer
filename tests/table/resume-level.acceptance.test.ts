import { describe, expect, it } from 'vitest';
import { sitAndGoLevel } from '../../src/engine/sit-and-go';
import { seatSession } from '../../src/table/session';
import { sessionRecord, type SessionRecord } from '../../src/table/session-record';
import { resumeSummary } from '../../src/table/table-view';

// TASK-5.6: Home's Resume subtitle shows a paused sit-and-go's level instead of the stake (REQ-002.6).

const META = {
  sessionId: 'e'.repeat(32),
  startedAt: new Date('2026-11-30T10:00:00Z'),
  updatedAt: new Date('2026-11-30T10:00:00Z'),
};

function sitAndGo(handsPlayed: number, players = 6): SessionRecord {
  return sessionRecord(
    { ...seatSession({ gameType: 'sit-and-go', players }), handNumber: handsPlayed + 1 },
    META,
  );
}

describe('TASK-5.6 Resume subtitle level', () => {
  it('a sit-and-go paused after hand 24 shows Level 3 and 24 hands with no stake', () => {
    const text = resumeSummary(sitAndGo(24));
    expect(text).toBe('Sit-and-go · 6 players · Level 3 · 24 hands · paused');
    for (const part of ['Sit-and-go', '6 players', 'Level 3', '24 hands']) {
      expect(text).toContain(part);
    }
    for (const stake of ['$', '/', '40/80', '20/40']) expect(text).not.toContain(stake);
    expect(resumeSummary(sitAndGo(24, 9))).toBe(
      'Sit-and-go · 9 players · Level 3 · 24 hands · paused',
    );
  });

  it('a sit-and-go paused after hand 95 shows Level 10', () => {
    const text = resumeSummary(sitAndGo(95));
    expect(text).toBe('Sit-and-go · 6 players · Level 10 · 95 hands · paused');
    expect(text).not.toContain('(final)');
    expect(resumeSummary(sitAndGo(90))).toContain('Level 10');
    expect(resumeSummary(sitAndGo(150))).toContain('Level 10');
  });

  it("the level is the next hand's level at each boundary and ignores the stored level", () => {
    const rows: readonly (readonly [number, string])[] = [
      [0, 'Sit-and-go · 6 players · Level 1 · 0 hands · paused'],
      [1, 'Sit-and-go · 6 players · Level 1 · 1 hand · paused'],
      [3, 'Sit-and-go · 6 players · Level 1 · 3 hands · paused'],
      [9, 'Sit-and-go · 6 players · Level 1 · 9 hands · paused'],
      [10, 'Sit-and-go · 6 players · Level 2 · 10 hands · paused'],
      [30, 'Sit-and-go · 6 players · Level 4 · 30 hands · paused'],
      [89, 'Sit-and-go · 6 players · Level 9 · 89 hands · paused'],
      [90, 'Sit-and-go · 6 players · Level 10 · 90 hands · paused'],
    ];
    for (const [handsPlayed, expected] of rows) {
      expect(resumeSummary(sitAndGo(handsPlayed)), `handsPlayed ${handsPlayed}`).toBe(expected);
    }
    for (let handsPlayed = 0; handsPlayed <= 100; handsPlayed++) {
      expect(resumeSummary(sitAndGo(handsPlayed))).toContain(
        ` · Level ${sitAndGoLevel(handsPlayed + 1)} · `,
      );
    }
    expect(resumeSummary({ ...sitAndGo(24), level: 7 })).toBe(
      'Sit-and-go · 6 players · Level 3 · 24 hands · paused',
    );
  });

  it('a cash Resume subtitle keeps its stake and shows no level', () => {
    const cash = sessionRecord({ ...seatSession(), handNumber: 133 }, META);
    const text = resumeSummary(cash);
    expect(text).toBe('Cash · 6 players · $4/$8 · 132 hands · paused');
    expect(text).not.toContain('Level');
  });
});
