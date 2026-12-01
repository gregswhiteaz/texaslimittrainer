import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import { openHandStore } from '../../src/storage/hand-store';
import type { HandStore } from '../../src/table/hand-record';
import {
  dealHand,
  foldUserToLeave,
  handInProgress,
  seatSession,
  type TableState,
} from '../../src/table/session';
import { handWrite, parseSessionRecord, sessionRecord } from '../../src/table/session-record';
import { reportView } from '../../src/table/session-report';
import { playSession } from '../support/session-play';
import { finishedWith, sitAndGoFinished } from '../support/table-scenarios';

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-11-30T10:00:00Z');
const PLAYED = new Date('2026-11-30T11:00:00Z');
const ENDED = new Date('2026-11-30T11:05:00Z');
const CODE = replayCodeFromWords([5, 11, 2, 3]);
const META = { sessionId: SESSION_ID, startedAt: STARTED, completedAt: PLAYED };

/** A 6-player sit-and-go table before hand 40 with `stacks` (ascending seats) and `button`. */
function sitAndGoAt40(stacks: readonly number[], button: number): TableState {
  const seated = seatSession({ gameType: 'sit-and-go' });
  return {
    ...seated,
    stacks: seated.stacks.map(({ seat }, i) => ({ seat, stack: stacks[i] as number })),
    button: button as TableState['button'],
    handNumber: 40,
  };
}

/** Stores `start`'s record, then hand 40 (`finished`) with the session after it, as the app does. */
async function storeHand40(
  store: HandStore,
  start: TableState,
  finished: TableState,
): Promise<void> {
  await store.putSession(
    sessionRecord(start, { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED }),
  );
  const { record, session } = handWrite(finished, META);
  await store.add(record, session);
}

/** SPEC-01 setup: hand 40 played, stacks after it [0, 2500, 2500, 2500, 1500, 0]. */
async function leftBetweenHands(): Promise<ReturnType<typeof openHandStore>> {
  const store = openHandStore(new IDBFactory());
  const start = sitAndGoAt40([0, 2500, 2500, 2500, 1500, 0], 3);
  const finished = finishedWith(dealHand(start, CODE), { 2: 2500, 3: 2500, 4: 2500, 5: 1500 });
  await storeHand40(store, start, finished);
  return store;
}

describe('sit-and-go leave storage acceptance', () => {
  it('leaving a sit-and-go between hands with the user and 3 bots holding chips records 4th of 6', async () => {
    const store = await leftBetweenHands();
    const before = await store.getSession(SESSION_ID);
    expect(before?.handsPlayed).toBe(40);
    expect(before && 'finishingPosition' in before).toBe(false);
    expect(await store.get(SESSION_ID, 40)).not.toBeNull();

    const report = await store.endSession(SESSION_ID, ENDED);
    expect(report).toMatchObject({ finishingPosition: 4, players: 6, cash: null });
    expect(reportView(report as NonNullable<typeof report>).tiles).toEqual([
      { key: 'finish', label: 'Result', value: '4th of 6' },
    ]);
    const session = await store.getSession(SESSION_ID);
    expect(session?.finishingPosition).toBe(4);
    expect(session?.endedAt).toBe(ENDED.toISOString());
    expect((await store.pausedSession()).session).toBeNull();
  });

  it('leaving mid-hand counts the players left after the hand, not a bot that busts in it', async () => {
    const store = openHandStore(new IDBFactory());
    const start = sitAndGoAt40([0, 0, 0, 20, 1500, 7480], 5);
    const dealt = dealHand(start, CODE);
    expect(handInProgress(dealt)).toBe(true);
    const folded = foldUserToLeave(dealt);
    expect(folded).not.toBe(dealt);
    expect(folded.hand?.players.find((p) => p.seat === 5)?.folded).toBe(true);
    const finished = finishedWith(folded, { 4: 0, 5: 1500, 6: 7500 });
    await storeHand40(store, start, finished);

    const report = await store.endSession(SESSION_ID, ENDED);
    const session = await store.getSession(SESSION_ID);
    expect(session?.handsPlayed).toBe(40);
    expect(session?.finishingPosition).toBe(2);
    expect(report?.finishingPosition).toBe(2);
    expect(reportView(report as NonNullable<typeof report>).tiles[0]?.value).toBe('2nd of 6');
    expect(await store.get(SESSION_ID, 41)).toBeNull();
  });

  it('a left sit-and-go record holds finishing position 4 of 6 and no hand after the one it was left in', async () => {
    const store = await leftBetweenHands();
    await store.endSession(SESSION_ID, ENDED);

    const session = await store.getSession(SESSION_ID);
    expect(session?.finishingPosition).toBe(4);
    expect(session?.config.players).toBe(6);
    expect(parseSessionRecord(session)).toEqual(session);
    expect(await store.get(SESSION_ID, 40)).not.toBeNull();
    expect(await store.get(SESSION_ID, 41)).toBeNull();
  });

  it('ending keeps an existing finishing position and adds none to a cash session', async () => {
    const store = openHandStore(new IDBFactory());
    const bust = sitAndGoFinished([0, 0, 0, 4210, 0, 4790]);
    const { record, session: busted } = handWrite(bust, META);
    expect(busted.finishingPosition).toBe(3);
    await store.add(record, busted);
    const report = await store.endSession(SESSION_ID, ENDED);
    expect(report?.finishingPosition).toBe(3);
    expect((await store.getSession(SESSION_ID))?.finishingPosition).toBe(3);

    const cashId = 'c'.repeat(32);
    const start = seatSession();
    await store.putSession(
      sessionRecord(start, { sessionId: cashId, startedAt: STARTED, updatedAt: STARTED }),
    );
    for (const done of playSession(start, 3, (n) => replayCodeFromWords([7, n, 2, 3]))) {
      const write = handWrite(done, { sessionId: cashId, startedAt: STARTED, completedAt: PLAYED });
      await store.add(write.record, write.session);
    }
    const stored = await store.getSession(cashId);
    const cashReport = await store.endSession(cashId, ENDED);
    const cash = await store.getSession(cashId);
    expect(cash).toEqual({ ...stored, endedAt: ENDED.toISOString() });
    expect(cash && 'finishingPosition' in cash).toBe(false);
    expect(cashReport && 'finishingPosition' in cashReport).toBe(false);
  });
});
