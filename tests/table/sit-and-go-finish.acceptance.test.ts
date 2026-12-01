import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import {
  dealHand,
  nextHand,
  nextHandDelay,
  nextStep,
  rebuy,
  seatSession,
  sitAndGoEndDelay,
  sitAndGoFinishingPosition,
  sitAndGoOver,
  userBusted,
} from '../../src/table/session';
import { findPausedSession, handWrite, parseSessionRecord } from '../../src/table/session-record';
import { reportView, sessionReport } from '../../src/table/session-report';
import { dealAfterDone } from '../../src/ui/table/useTableSession';
import { KINGS_SHOWDOWN, finishedWith, sitAndGoFinished } from '../support/table-scenarios';

// TASK-5.7: a sit-and-go ends when the user busts or holds every chip, with the user's finishing position.

const CODE = replayCodeFromWords([1, 1, 2, 3]);
const META = {
  sessionId: '0123456789abcdef0123456789abcdef',
  startedAt: new Date('2026-11-29T10:00:00Z'),
  completedAt: new Date('2026-11-29T10:05:00Z'),
};
const ENDED = new Date('2026-11-29T10:06:00Z');
const USER_THIRD = [0, 0, 0, 4210, 0, 4790];
const ONE_BUST = [0, 1979, 1500, 1500, 1500, 2521];

describe('sit-and-go finish acceptance', () => {
  it('a user bust with 2 bots holding chips stores finishing position 3 and reports 3rd of 6', () => {
    const done = sitAndGoFinished(USER_THIRD);
    expect(sitAndGoFinishingPosition(done)).toBe(3);
    const { session } = handWrite(done, META);
    expect(session.finishingPosition).toBe(3);
    expect(session.config.players).toBe(6);
    expect(parseSessionRecord(session)).toEqual(session);
    const report = sessionReport(session, ENDED);
    expect(report).toMatchObject({ finishingPosition: 3, players: 6, cash: null });
    expect(reportView(report).tiles).toEqual([
      { key: 'finish', label: 'Result', value: '3rd of 6' },
    ]);
    expect(nextStep(nextHand(done))).toBe('over');
    expect(dealAfterDone(done, CODE)).toBe(done);
  });

  it('a bot busting in the same hand as the user is not counted', () => {
    const start = nextHand(sitAndGoFinished([0, 0, 3000, 1500, 1500, 3000]));
    const done = finishedWith(dealHand(start, CODE), { 3: 0, 4: 4400, 5: 0, 6: 4600 });
    expect(done.hand?.players.map((p) => p.seat)).toEqual([3, 4, 5, 6]);
    expect(sitAndGoFinishingPosition(done)).toBe(3);
    expect(handWrite(done, META).session.finishingPosition).toBe(3);
  });

  it('a heads-up bust finishes 2nd of 2', () => {
    const table = seatSession({ gameType: 'sit-and-go', players: 2 });
    const { userSeat } = table.config;
    const bot = table.seats.find((s) => s.kind === 'bot')?.seat as number;
    const done = finishedWith(dealHand(table, CODE), { [userSeat]: 0, [bot]: 3000 });
    const { session } = handWrite(done, META);
    expect(session.finishingPosition).toBe(2);
    expect(reportView(sessionReport(session, ENDED)).tiles[0]?.value).toBe('2nd of 2');
  });

  it('winning every chip at 9 players finishes 1st of 9 and deals nothing more', () => {
    const table = seatSession({ gameType: 'sit-and-go', players: 9 });
    const { userSeat } = table.config;
    const stacks = Object.fromEntries(
      table.seats.map((s) => [s.seat, s.seat === userSeat ? 13_500 : 0]),
    );
    const done = finishedWith(dealHand(table, CODE), stacks);
    expect(sitAndGoOver(done)).toBe(true);
    const { session } = handWrite(done, META);
    expect(session.finishingPosition).toBe(1);
    expect(reportView(sessionReport(session, ENDED)).tiles[0]?.value).toBe('1st of 9');
    const next = nextHand(done);
    expect(nextStep(next)).toBe('over');
    expect(() => dealHand(next, CODE)).toThrow(new RangeError('The sit-and-go is over'));
    expect(nextHandDelay(done)).toBeNull();
  });

  it('a finished sit-and-go offers no rebuy and ends 1500 ms after the result unless held', () => {
    const done = sitAndGoFinished(USER_THIRD);
    expect(userBusted(done)).toBe(false);
    expect(nextStep(nextHand(done))).not.toBe('rebuy');
    expect(() => rebuy(nextHand(done))).toThrow(new RangeError('No rebuy: the user has chips'));
    expect(sitAndGoEndDelay(done)).toBe(1500);
    expect(sitAndGoEndDelay(done, true)).toBeNull();
    expect(nextHandDelay(done)).toBeNull();
    expect(sitAndGoEndDelay(sitAndGoFinished(ONE_BUST))).toBeNull();
    expect(sitAndGoEndDelay(KINGS_SHOWDOWN)).toBeNull();
  });

  it('a finished sit-and-go record is never the paused session', () => {
    const finished = handWrite(sitAndGoFinished(USER_THIRD), META).session;
    expect(finished.finishingPosition).toBe(3);
    expect(finished.endedAt).toBeUndefined();
    expect(findPausedSession([finished])).toEqual({ session: null, rejected: [] });
    expect(findPausedSession([{ ...finished, endedAt: ENDED.toISOString() }]).session).toBeNull();

    const running = handWrite(sitAndGoFinished(ONE_BUST), META).session;
    expect(findPausedSession([running]).session).toEqual(running);
    const laterFinished = {
      ...finished,
      sessionId: 'ffffffffffffffffffffffffffffffff',
      updatedAt: '2026-11-29T11:00:00.000Z',
    };
    expect(findPausedSession([laterFinished, running]).session).toEqual(running);
    expect(findPausedSession([running, laterFinished]).session).toEqual(running);
  });
});
