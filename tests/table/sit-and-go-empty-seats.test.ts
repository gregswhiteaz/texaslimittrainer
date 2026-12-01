import { describe, expect, it } from 'vitest';
import { replayCodeFromWords } from '../../src/engine/deck';
import { nextButton, type HandState } from '../../src/engine/hand';
import {
  completedHand,
  dealHand,
  nextHand,
  seatSession,
  sitAndGoEmptySeat,
  type TableState,
} from '../../src/table/session';
import { handWrite, parseSessionRecord } from '../../src/table/session-record';
import { positionName, tableView } from '../../src/table/table-view';
import { playHand } from '../support/session-play';
import { sitAndGoFinished } from '../support/table-scenarios';

const CODE = replayCodeFromWords([5, 2, 0, 9]);
const META = {
  sessionId: 'abcdef0123456789abcdef0123456789',
  startedAt: new Date('2026-11-29T10:00:00Z'),
  completedAt: new Date('2026-11-29T10:05:00Z'),
};

/** A 9-seat sit-and-go, user seat 5, button 1, with seats 6, 7 and 8 on 0. */
function nineSeatsThreeEmpty(): TableState {
  const seated = seatSession({ gameType: 'sit-and-go', players: 9, button: 1 });
  return {
    ...seated,
    stacks: seated.stacks.map((s) => (s.seat >= 6 && s.seat <= 8 ? { ...s, stack: 0 } : s)),
  };
}

describe('sit-and-go empty seats', () => {
  it('nextHand keeps the button when one player is left and completedHand lists only dealt-in seats', () => {
    // The button seat (6) busts with the rest: one player left, so the button stays put and the write parses.
    const last = sitAndGoFinished([0, 0, 0, 0, 9000, 0]);
    const next = nextHand(last);
    expect(next.button).toBe((last.hand as HandState).button);
    expect(next.button).toBe(6);
    const { session } = handWrite(last, META);
    expect(parseSessionRecord(session)).toEqual(session);

    // The button seat busts with 2 or more left: nextButton from it.
    const buttonBust = sitAndGoFinished([1500, 1500, 1500, 1500, 3000, 0]);
    const moved = nextHand(buttonBust);
    expect(moved.button).toBe(nextButton(moved.stacks, 6));
    expect(moved.button).toBe(1);

    // A hand with empty seats lists only its dealt-in seats.
    const table = playHand(nineSeatsThreeEmpty(), CODE);
    expect(completedHand(table)?.seats.map((s) => s.seat)).toEqual([1, 2, 3, 4, 5, 9]);
    expect(sitAndGoEmptySeat(table, 7)).toBe(true);
    expect(sitAndGoEmptySeat(table, 9)).toBe(false);
  });

  it('nextHand after a hand with empty seats carries every seat and keeps the empty seats on 0', () => {
    const table = playHand(nineSeatsThreeEmpty(), CODE);
    const next = nextHand(table);
    expect(next.stacks.map((s) => s.seat)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const seat of [6, 7, 8]) {
      expect(next.stacks.find((s) => s.seat === seat)?.stack, `seat ${seat}`).toBe(0);
      expect(sitAndGoEmptySeat(next, seat)).toBe(true);
    }
    for (const finished of [table, playHand(next, CODE)]) {
      const { session } = handWrite(finished, META);
      expect(parseSessionRecord(session)).toEqual(session);
    }
  });

  it('position names count only seats dealt in and slots stay put', () => {
    const before = tableView(seatSession({ gameType: 'sit-and-go', players: 9, button: 1 }));
    const between = tableView(nineSeatsThreeEmpty());
    const dealt = tableView(dealHand(nineSeatsThreeEmpty(), CODE));
    const expected = positionName(5, [1, 2, 3, 4, 5, 9], 1);
    expect(expected).toBe('Hijack');
    for (const view of [between, dealt]) {
      expect(view.seats.find((s) => s.isUser)?.position).toBe(expected);
      for (const seat of view.seats) {
        const was = before.seats.find((s) => s.seat === seat.seat);
        expect(seat.slot, `seat ${seat.seat}`).toEqual(was?.slot);
        expect(seat.betSide, `seat ${seat.seat}`).toEqual(was?.betSide);
      }
      expect(view.seats.filter((s) => s.empty === true).map((s) => s.seat)).toEqual([6, 7, 8]);
    }

    const alone = seatSession({ gameType: 'sit-and-go' });
    const onlyUser: TableState = {
      ...alone,
      stacks: alone.stacks.map((s) => (s.seat === 5 ? s : { ...s, stack: 0 })),
    };
    expect(() => tableView(onlyUser)).not.toThrow();
    expect(tableView(onlyUser).seats.find((s) => s.isUser)?.position).toBeNull();
  });
});
