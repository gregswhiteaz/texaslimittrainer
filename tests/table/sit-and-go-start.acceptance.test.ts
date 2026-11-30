import { describe, expect, it } from 'vitest';
import type { HandState } from '../../src/engine/hand';
import { playerView } from '../../src/engine/player-view';
import {
  DEFAULT_SESSION_CONFIG,
  botTurn,
  configForGameType,
  configForPlayers,
  dealHand,
  seatSession,
  stepBot,
  type TableState,
} from '../../src/table/session';
import { parseSessionRecord, sessionRecord } from '../../src/table/session-record';
import { SCENARIO_CODE } from '../support/table-scenarios';

const SIT_AND_GO_STAKES = { smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 };

/** The table the Game Config path seats for a sit-and-go of `players`. */
const sitAndGo = (players: number): TableState =>
  seatSession(
    configForGameType(
      configForPlayers(DEFAULT_SESSION_CONFIG, players),
      'sit-and-go',
      DEFAULT_SESSION_CONFIG.stake,
    ),
  );

const seatNumbers = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

function startRecord(table: TableState) {
  const startedAt = new Date('2026-11-29T12:00:00.000Z');
  const written = sessionRecord(table, {
    sessionId: '0'.repeat(31) + '1',
    startedAt,
    updatedAt: startedAt,
  });
  const json = JSON.stringify(written);
  return { record: parseSessionRecord(JSON.parse(json)), json };
}

function expectCarries(
  table: TableState,
  gameType: 'cash' | 'sit-and-go',
  level: number | null,
  bigBet: number,
) {
  const hand = table.hand as HandState;
  expect(hand.gameType).toBe(gameType);
  expect(hand.level).toBe(level);
  const views = [botTurn(table).view, playerView(hand, table.config.userSeat)];
  for (const view of views) {
    expect(view.gameType).toBe(gameType);
    expect(view.level).toBe(level);
    expect(view.stakes.bigBet).toBe(bigBet);
  }
}

describe('Sit-and-go start acceptance', () => {
  it('every table size from 2 to 10 starts every seat at 1,500 chips', () => {
    for (let n = 2; n <= 10; n++) {
      const table = sitAndGo(n);
      expect(table.stacks, `${n} players`).toEqual(
        seatNumbers(n).map((seat) => ({ seat, stack: 1500 })),
      );
      expect(table.stakes, `${n} players`).toEqual(SIT_AND_GO_STAKES);

      const hand = dealHand(table, SCENARIO_CODE).hand as HandState;
      expect(hand.players, `${n} players`).toHaveLength(n);
      for (const player of hand.players) expect(player.startingStack).toBe(1500);
      expect(hand.players.reduce((sum, p) => sum + p.startingStack, 0)).toBe(1500 * n);
      const [small, big] = hand.actions;
      expect(small).toMatchObject({ type: 'small-blind', amount: 10, added: 10 });
      expect(big).toMatchObject({ type: 'big-blind', amount: 20, added: 20 });
      if (n === 2) expect(small?.seat).toBe(hand.button);
    }
  });

  it('the start record holds sit-and-go, the starting player count and no stake or buy-in', () => {
    for (const n of [2, 6, 10]) {
      const { record, json } = startRecord(sitAndGo(n));
      expect(record.config.gameType, `${n} players`).toBe('sit-and-go');
      expect(record.config.players).toBe(n);
      expect('stake' in record.config).toBe(false);
      expect(record.rebuys).toBe(0);
      expect(record.level).toBe(1);
      expect(record.handsPlayed).toBe(0);
      expect(record.seats).toHaveLength(n);
      for (const seat of record.seats) expect(seat.stack).toBe(1500);
      expect(json).not.toContain('"stake"');
      expect(json).not.toContain('"buyIn"');
    }

    const cash = startRecord(seatSession()).record;
    expect(cash.config.gameType).toBe('cash');
    expect(cash.config.gameType === 'cash' && cash.config.stake).toEqual({
      smallBet: 4,
      bigBet: 8,
    });
    expect(cash.level).toBeNull();
  });

  it('a sit-and-go hand and its views carry game type sit-and-go and level 1', () => {
    const sng = dealHand(seatSession({ gameType: 'sit-and-go' }), SCENARIO_CODE);
    expectCarries(sng, 'sit-and-go', 1, 40);
    expectCarries(stepBot(sng), 'sit-and-go', 1, 40);

    const cash = dealHand(seatSession(), SCENARIO_CODE);
    expectCarries(cash, 'cash', null, 8);
    expectCarries(stepBot(cash), 'cash', null, 8);
  });
});
