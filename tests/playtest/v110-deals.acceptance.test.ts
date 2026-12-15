import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { seatLineUp } from '../../src/bots/lineup';
import { formatCard } from '../../src/engine/cards';
import { GAMES, replayWithBots, type HandRecord } from '../../src/playtest/runner';
import { checkOrCall, dealToRiver, type DealCase } from '../support/v110-compat';

const TEST_TIMEOUT_MS = 120_000;

/** Captured once at tag v1.1.0 (4254c346) with dealToRiver; never regenerated (A-4). */
const fixture = JSON.parse(
  readFileSync(new URL('../fixtures/v1.1.0/deals.json', import.meta.url), 'utf8'),
) as {
  readonly capturedAt: string;
  readonly deals: readonly (DealCase & {
    readonly holeCards: [number, string][];
    readonly board: string;
  })[];
};

describe('TASK-16.11 v1.1.0 replay codes', () => {
  it(
    'every v1.1.0 replay code deals the same hole cards to every seat and the same five-card board',
    () => {
      expect(fixture.capturedAt).toBe('4254c346');
      expect(fixture.deals).toHaveLength(40);
      expect(new Set(fixture.deals.map((d) => d.size))).toEqual(
        new Set([2, 3, 4, 5, 6, 7, 8, 9, 10]),
      );
      expect(new Set(fixture.deals.map((d) => d.game))).toEqual(new Set(['cash', 'sng']));
      expect(fixture.deals.some((d) => d.game === 'sng' && (d.level ?? 1) > 1)).toBe(true);
      for (const deal of fixture.deals) {
        const { replayCode, game, size, button, level, holeCards, board } = deal;
        const now = dealToRiver({ replayCode, game, size, button, ...(level && { level }) });
        expect(board.split(' '), replayCode).toHaveLength(5);
        expect(now, replayCode).toEqual({ holeCards, board });
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "replaying every v1.1.0 replay code against today's Mixed bots deals the same hole cards and board cards",
    () => {
      let rivers = 0;
      for (const deal of fixture.deals) {
        const { replayCode, game, size, button, level } = deal;
        const { stakes, startingStack } = GAMES[game];
        const record: HandRecord = {
          replayCode,
          stakes,
          seats: Array.from({ length: size }, (_, i) => ({ seat: i + 1, stack: startingStack })),
          button,
          actions: [],
          game,
          size,
          ...(level && { level }),
        };
        const replay = replayWithBots(record, seatLineUp('Mixed', size, 1), checkOrCall);
        expect(replay.violations, replayCode).toBe(0);
        expect(
          replay.final.players.map((p) => [p.seat, p.holeCards.map(formatCard).join(' ')]),
          replayCode,
        ).toEqual(deal.holeCards);
        const dealt = replay.final.board.map(formatCard);
        expect(dealt, replayCode).toEqual(deal.board.split(' ').slice(0, dealt.length));
        if (dealt.length === 5) rivers++;
      }
      expect(rivers).toBeGreaterThanOrEqual(30);
    },
    TEST_TIMEOUT_MS,
  );
});
