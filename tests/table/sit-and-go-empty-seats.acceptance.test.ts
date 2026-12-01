import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { nextReplacementName } from '../../src/bots/lineup';
import { replayCodeFromWords } from '../../src/engine/deck';
import type { HandState } from '../../src/engine/hand';
import {
  buyIn,
  dealHand,
  nextHand,
  nextHandDelay,
  nextStep,
  sitAndGoEmptySeat,
  sitAndGoOver,
  type TableState,
} from '../../src/table/session';
import {
  findPausedSession,
  handWrite,
  parseSessionRecord,
  restoreSession,
  sessionRecord,
} from '../../src/table/session-record';
import { tableView } from '../../src/table/table-view';
import { dealAfterDone } from '../../src/ui/table/useTableSession';
import { KINGS_SHOWDOWN, sitAndGoFinished, withFinalStacks } from '../support/table-scenarios';

const CODE = replayCodeFromWords([1, 1, 2, 3]);
const META = {
  sessionId: '0123456789abcdef0123456789abcdef',
  startedAt: new Date('2026-11-29T10:00:00Z'),
  completedAt: new Date('2026-11-29T10:05:00Z'),
};
const ONE_BUST = [0, 1979, 1500, 1500, 1500, 2521];
const TWO_BUSTS = [0, 0, 3000, 1500, 1500, 2521];
const USER_BUST = [1500, 1500, 1500, 1500, 0, 3000];
const ONE_LEFT = [0, 0, 0, 0, 9000, 0];
const OVER = new RangeError('The sit-and-go is over');

const dealtSeats = (table: TableState): number[] =>
  (table.hand as HandState).players.map((p) => p.seat);

/** Every `.ts`/`.tsx` file under `dir`. */
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('sit-and-go empty seats acceptance', () => {
  it('a busted sit-and-go bot leaves and the next hand is dealt to the 5 players left', () => {
    const done = sitAndGoFinished(ONE_BUST);
    const names = done.seats.map((s) => s.name);
    for (const dealt of [dealHand(nextHand(done), CODE), dealAfterDone(done, CODE)]) {
      expect(dealtSeats(dealt)).toEqual([2, 3, 4, 5, 6]);
      expect(dealt.seats).toEqual(done.seats);
      expect(dealt.botIds).toEqual(done.botIds);
      expect(dealt.nextBotId).toBe(done.nextBotId);
      expect(dealt.nextBotName).toBe(done.nextBotName);
      expect(sitAndGoEmptySeat(dealt, 1)).toBe(true);
      expect(dealt.seats.every((s) => names.includes(s.name))).toBe(true);
      expect(dealt.stacks).toEqual(ONE_BUST.map((stack, i) => ({ seat: i + 1, stack })));
    }
  });

  it('two bots busting in the same hand leave both seats empty and add no bot', () => {
    const done = sitAndGoFinished(TWO_BUSTS);
    const next = nextHand(done);
    expect(sitAndGoEmptySeat(next, 1)).toBe(true);
    expect(sitAndGoEmptySeat(next, 2)).toBe(true);
    expect(sitAndGoEmptySeat(next, 3)).toBe(false);
    const dealt = dealHand(next, CODE);
    expect(dealtSeats(dealt)).toEqual([3, 4, 5, 6]);
    expect(sitAndGoEmptySeat(dealt, 1)).toBe(true);
    expect(sitAndGoEmptySeat(dealt, 2)).toBe(true);
    expect(dealt.seats).toEqual(done.seats);
    expect(dealt.botIds).toEqual(done.botIds);
    expect(dealt.nextBotId).toBe(done.nextBotId);
    expect(dealt.nextBotName).toBe(done.nextBotName);
    const empty = tableView(dealt).seats.filter((s) => s.empty === true);
    expect(empty.map((s) => s.seat)).toEqual([1, 2]);
  });

  it('the button and blinds move past an empty seat to occupied seats', () => {
    for (const [final, button, blinds] of [
      [ONE_BUST, 2, [3, 4]],
      [TWO_BUSTS, 3, [4, 5]],
    ] as const) {
      const done = sitAndGoFinished([...final]);
      expect(done.hand?.button).toBe(6);
      const dealt = dealHand(nextHand(done), CODE);
      const hand = dealt.hand as HandState;
      expect(hand.button).toBe(button);
      expect(hand.actions.slice(0, 2).map((a) => [a.type, a.seat])).toEqual([
        ['small-blind', blinds[0]],
        ['big-blind', blinds[1]],
      ]);
      const view = tableView(dealt);
      expect(view.seats.filter((s) => s.isButton).map((s) => s.seat)).toEqual([button]);
      expect(view.seats.find((s) => s.seat === 1)?.isButton).toBe(false);
    }
  });

  it('a bot on 0 no longer stops the sit-and-go and only the user on 0 or one player left ends dealing', () => {
    for (const final of [ONE_BUST, TWO_BUSTS]) {
      const done = sitAndGoFinished(final);
      expect(sitAndGoOver(done)).toBe(false);
      expect(nextHandDelay(done)).toBe(1500);
      expect(nextStep(dealAfterDone(done, CODE))).not.toBe('done');
      expect(dealAfterDone(done, CODE).hand).not.toBeNull();
      expect(nextStep(nextHand(done))).toBe('deal');
    }
    for (const final of [USER_BUST, ONE_LEFT]) {
      const done = sitAndGoFinished(final);
      expect(sitAndGoOver(done)).toBe(true);
      expect(nextHandDelay(done)).toBeNull();
      expect(dealAfterDone(done, CODE)).toBe(done);
      const next = nextHand(done);
      expect(sitAndGoOver(next)).toBe(true);
      expect(nextStep(next)).toBe('over');
      expect(() => dealHand(next, CODE)).toThrow(OVER);
    }
    // Never mid-hand, never in cash.
    const midHand = dealHand(nextHand(sitAndGoFinished(ONE_BUST)), CODE);
    expect(sitAndGoOver(midHand)).toBe(false);
    expect(sitAndGoOver(withFinalStacks([160, 222, 160, 160, 0, 165]))).toBe(false);
    expect(sitAndGoEmptySeat(nextHand(withFinalStacks([0, 222, 160, 160, 160, 165])), 1)).toBe(
      false,
    );

    const src = join(import.meta.dirname, '../../src');
    const stale = sourceFiles(src).filter((path) => {
      const text = readFileSync(path, 'utf8');
      return text.includes('sitAndGoStopped') || text.includes("'stopped'");
    });
    expect(stale).toEqual([]);
  });

  it('a stored sit-and-go with an empty seat parses, resumes and deals the players left', () => {
    const { session } = handWrite(sitAndGoFinished(ONE_BUST), META);
    expect(session.seats.find((s) => s.seat === 1)?.stack).toBe(0);
    expect(parseSessionRecord(session)).toEqual(session);
    const paused = findPausedSession([session]);
    expect(paused.session).toEqual(session);
    expect(paused.rejected).toEqual([]);
    const restored = restoreSession(session);
    expect(nextStep(restored)).toBe('deal');
    expect(sitAndGoEmptySeat(restored, 1)).toBe(true);
    const dealt = dealHand(restored, CODE);
    expect(dealtSeats(dealt)).toEqual([2, 3, 4, 5, 6]);
    expect(sitAndGoEmptySeat(dealt, 1)).toBe(true);

    const userBust = handWrite(sitAndGoFinished(USER_BUST), META).session;
    expect(parseSessionRecord(userBust)).toEqual(userBust);
    expect(findPausedSession([userBust]).rejected).toEqual([]);
    expect(nextStep(restoreSession(userBust))).toBe('over');

    const cash = sessionRecord(
      {
        ...KINGS_SHOWDOWN,
        hand: null,
        stacks: [0, 222, 160, 160, 160, 165].map((stack, i) => ({ seat: i + 1, stack })),
      },
      { sessionId: META.sessionId, startedAt: META.startedAt, updatedAt: META.completedAt },
    );
    expect(() => parseSessionRecord(cash)).toThrow(
      new RangeError('Stack at seat 1 must be an integer of at least 1'),
    );
  });

  it('a busted cash bot is still replaced', () => {
    const done = withFinalStacks([0, 222, 160, 160, 160, 165]);
    const next = nextHand(done);
    const { name } = nextReplacementName(
      done.nextBotName,
      done.seats.map((s) => s.name),
    );
    expect(next.seats[0]).toEqual({ seat: 1, kind: 'bot', name, style: done.seats[0]?.style });
    expect(next.seats[0]?.name).not.toBe(done.seats[0]?.name);
    expect(next.stacks[0]).toEqual({ seat: 1, stack: buyIn({ smallBet: 4, bigBet: 8 }) });
    expect(next.botIds[1]).toBe(done.nextBotId);
    expect(next.nextBotId).toBe(done.nextBotId + 1);
    expect(next.button).toBe(1);
    expect(next.seats.some((s) => sitAndGoEmptySeat(next, s.seat))).toBe(false);
    expect(tableView(next).seats.some((s) => s.empty === true)).toBe(false);
  });
});
