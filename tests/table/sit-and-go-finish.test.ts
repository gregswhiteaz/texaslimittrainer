import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import {
  dealHand,
  nextHand,
  nextHandDelay,
  nextStep,
  seatSession,
  sitAndGoEndDelay,
  sitAndGoFinishingPosition,
  type TableState,
} from '../../src/table/session';
import { handWrite, sessionRecord } from '../../src/table/session-record';
import {
  KINGS_SHOWDOWN,
  SIT_AND_GO_DEALT,
  finishedWith,
  sitAndGoFinished,
  withFinalStacks,
} from '../support/table-scenarios';

const CODE = replayCodeFromWords([1, 1, 2, 3]);
const META = {
  sessionId: '0123456789abcdef0123456789abcdef',
  startedAt: new Date('2026-11-29T10:00:00Z'),
  completedAt: new Date('2026-11-29T10:05:00Z'),
};
const RECORD_META = { ...META, updatedAt: META.completedAt };

const userThird = sitAndGoFinished([0, 0, 0, 4210, 0, 4790]);
const running = sitAndGoFinished([0, 1979, 1500, 1500, 1500, 2521]);
const cashBust = withFinalStacks([160, 222, 160, 160, 0, 165]);

function headsUpBust(): TableState {
  const table = seatSession({ gameType: 'sit-and-go', players: 2 });
  const bot = table.seats.find((s) => s.kind === 'bot')?.seat as number;
  return finishedWith(dealHand(table, CODE), { [table.config.userSeat]: 0, [bot]: 3000 });
}

function nineWin(): TableState {
  const table = seatSession({ gameType: 'sit-and-go', players: 9 });
  const { userSeat } = table.config;
  return finishedWith(
    dealHand(table, CODE),
    Object.fromEntries(table.seats.map((s) => [s.seat, s.seat === userSeat ? 13_500 : 0])),
  );
}

function sameHandBust(): TableState {
  const start = nextHand(sitAndGoFinished([0, 0, 3000, 1500, 1500, 3000]));
  return finishedWith(dealHand(start, CODE), { 3: 0, 4: 4400, 5: 0, 6: 4600 });
}

describe('sit-and-go finish', () => {
  it('finishing position is null unless the sit-and-go is over', () => {
    const notOver: TableState[] = [
      seatSession({ gameType: 'sit-and-go' }),
      SIT_AND_GO_DEALT,
      running,
      cashBust,
    ];
    for (const table of notOver) expect(sitAndGoFinishingPosition(table)).toBeNull();
    expect(
      'finishingPosition' in sessionRecord(seatSession({ gameType: 'sit-and-go' }), RECORD_META),
    ).toBe(false);
    expect('finishingPosition' in handWrite(running, META).session).toBe(false);
    expect('finishingPosition' in handWrite(cashBust, META).session).toBe(false);

    const over = nextHand(userThird);
    expect(over.hand).toBeNull();
    expect(sitAndGoFinishingPosition(over)).toBe(sitAndGoFinishingPosition(userThird));
    expect(sessionRecord(over, RECORD_META).finishingPosition).toBe(3);
  });

  it('the end delay and the next-hand delay never both apply', () => {
    const tables: TableState[] = [
      userThird,
      sameHandBust(),
      headsUpBust(),
      nineWin(),
      running,
      KINGS_SHOWDOWN,
      cashBust,
      SIT_AND_GO_DEALT,
    ];
    for (const table of tables) {
      for (const hold of [false, true]) {
        const deal = nextHandDelay(table, hold);
        const end = sitAndGoEndDelay(table, hold);
        expect(deal !== null && end !== null).toBe(false);
        if (nextStep(table) !== 'done') expect(end).toBeNull();
      }
    }
    expect(sitAndGoEndDelay(SIT_AND_GO_DEALT)).toBeNull();
    expect(sitAndGoEndDelay(nextHand(userThird))).toBeNull();
    expect(nextHandDelay(running)).toBe(1500);
  });
});
