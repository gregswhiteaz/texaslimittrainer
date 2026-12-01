import { describe, expect, it } from 'vitest';
import { replayCodeFromWords, type ReplayCode } from '../../src/engine/deck';
import type { HandState } from '../../src/engine/hand';
import { sitAndGoStakes } from '../../src/engine/sit-and-go';
import {
  dealHand,
  nextHand,
  nextStep,
  seatSession,
  stepBot,
  applyUserAction,
  type SessionConfig,
  type TableState,
} from '../../src/table/session';
import {
  handWrite,
  restoreSession,
  sessionRecord,
  type SessionRecord,
} from '../../src/table/session-record';
import { headerText, tableView } from '../../src/table/table-view';
import { checkOrCall, playHand } from '../support/session-play';

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-11-30T10:00:00Z');
const META = { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED };
const WRITE_META = { sessionId: SESSION_ID, startedAt: STARTED, completedAt: STARTED };
const codeFor = (hand: number): ReplayCode => replayCodeFromWords([7, 3, 5, hand]);
const SNG: Partial<SessionConfig> = { gameType: 'sit-and-go' };

/** A record as it comes back from storage: through JSON. */
const stored = (record: SessionRecord): SessionRecord => JSON.parse(JSON.stringify(record));

/** The table restored from a session record of `config` after `handsPlayed` completed hands. */
function restoredAfter(config: Partial<SessionConfig>, handsPlayed: number): TableState {
  const table: TableState = { ...seatSession(config), handNumber: handsPlayed + 1 };
  return restoreSession(stored(sessionRecord(table, META)));
}

const header = (table: TableState): string => tableView(table).header;

describe('level header acceptance', () => {
  it('hand 24 reads Level 3, 40/80 and 7 hands to next level with no stake', () => {
    const six = dealHand(restoredAfter(SNG, 23), codeFor(24));
    expect(six.handNumber).toBe(24);
    expect(header(six)).toBe(
      'Sit-and-go · 6 players · Level 3 · 40/80 · 7 hands to next level · Hand #24',
    );
    expect(header(six)).not.toContain('$');

    const nine = dealHand(restoredAfter({ ...SNG, players: 9 }, 23), codeFor(24));
    expect(header(nine)).toBe(
      'Sit-and-go · 9 players · Level 3 · 40/80 · 7 hands to next level · Hand #24',
    );
    expect(header(nine)).not.toContain('$');

    const cash = dealHand(restoredAfter({}, 23), codeFor(24));
    expect(header(cash)).toBe('Cash · 6 players · $4/$8 · Hand #24');
  });

  it('hand 30 reads 1 hand to next level and hand 31 reads Level 4, 60/120 and 10 hands', () => {
    const hand30 = dealHand(restoredAfter(SNG, 29), codeFor(30));
    expect(header(hand30)).toBe(
      'Sit-and-go · 6 players · Level 3 · 40/80 · 1 hand to next level · Hand #30',
    );
    const done30 = playHand(restoredAfter(SNG, 29), codeFor(30));
    const hand31 = dealHand(nextHand(done30), codeFor(31));
    expect(hand31.handNumber).toBe(31);
    expect(header(hand31)).toBe(
      'Sit-and-go · 6 players · Level 4 · 60/120 · 10 hands to next level · Hand #31',
    );

    const config = seatSession(SNG).config;
    for (let h = 1; h <= 90; h++) {
      const text = headerText(config, h);
      const left = h % 10 === 0 ? '1 hand' : `${10 - ((h - 1) % 10)} hands`;
      expect(text, `hand ${h}`).toContain(` · Level ${Math.ceil(h / 10)} · `);
      expect(text, `hand ${h}`).toContain(` · ${left} to next level · Hand #${h}`);
    }
  });

  it('hand 91 and later read Level 10 (final) and 600/1,200 with no countdown', () => {
    for (const h of [91, 92, 100, 101, 150, 999]) {
      const view = tableView({ ...seatSession(SNG), handNumber: h });
      expect(view.header, `hand ${h}`).toBe(
        `Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #${h}`,
      );
      expect(view.header).not.toContain('to next level');
    }
    expect(header({ ...seatSession(SNG), handNumber: 90 })).toBe(
      'Sit-and-go · 6 players · Level 9 · 400/800 · 1 hand to next level · Hand #90',
    );
  });

  it('a sit-and-go paused after hand 24 resumes at hand 25, Level 3, 6 hands to next level, same stacks', () => {
    const endOfHand24 = playHand(restoredAfter(SNG, 23), codeFor(24));
    const { session } = handWrite(endOfHand24, WRITE_META);
    const resumed = restoreSession(stored(session));
    expect(resumed.handNumber).toBe(25);
    const expectedHeader =
      'Sit-and-go · 6 players · Level 3 · 40/80 · 6 hands to next level · Hand #25';
    expect(header(resumed)).toBe(expectedHeader);
    expect(resumed.stacks).toEqual(nextHand(endOfHand24).stacks);

    const dealt = dealHand(resumed, codeFor(25));
    const hand = dealt.hand as HandState;
    expect(hand.level).toBe(3);
    expect(hand.stakes).toEqual(sitAndGoStakes(3));
    expect(header(dealt)).toBe(expectedHeader);
  });

  it('closing the app during hand 30 resumes hand 30 at Level 3 and hand 31 starts Level 4', () => {
    const { session } = handWrite(playHand(restoredAfter(SNG, 28), codeFor(29)), WRITE_META);
    const record = stored(session);

    // Hand 30 is dealt and a few actions are taken, but nothing is stored before the app closes.
    let abandoned = dealHand(restoreSession(record), codeFor(30));
    for (let i = 0; i < 3 && nextStep(abandoned) !== 'done'; i++) {
      abandoned =
        nextStep(abandoned) === 'bot'
          ? stepBot(abandoned)
          : applyUserAction(abandoned, checkOrCall(abandoned.hand as HandState));
    }
    expect((abandoned.hand as HandState).actions.length).toBeGreaterThan(2);

    const resumed = restoreSession(record);
    expect(resumed.handNumber).toBe(30);
    expect(header(resumed)).toBe(
      'Sit-and-go · 6 players · Level 3 · 40/80 · 1 hand to next level · Hand #30',
    );
    expect((dealHand(resumed, codeFor(30)).hand as HandState).level).toBe(3);

    const hand31 = dealHand(nextHand(playHand(resumed, codeFor(30))), codeFor(31));
    const hand = hand31.hand as HandState;
    expect(hand31.handNumber).toBe(31);
    expect(hand.level).toBe(4);
    expect(hand.stakes).toEqual(sitAndGoStakes(4));
    expect(header(hand31)).toBe(
      'Sit-and-go · 6 players · Level 4 · 60/120 · 10 hands to next level · Hand #31',
    );
  });

  it('between hands 10 and 11 the header already reads Level 2 and 30/60', () => {
    const done10 = playHand(restoredAfter(SNG, 9), codeFor(10));
    expect(header(done10)).toBe(
      'Sit-and-go · 6 players · Level 1 · 20/40 · 1 hand to next level · Hand #10',
    );

    const between = nextHand(done10);
    expect(between.hand).toBeNull();
    expect(between.stakes).toEqual(sitAndGoStakes(2));
    expect(between.stakes).toEqual({ smallBlind: 15, bigBlind: 30, smallBet: 30, bigBet: 60 });
    const expectedHeader =
      'Sit-and-go · 6 players · Level 2 · 30/60 · 10 hands to next level · Hand #11';
    expect(header(between)).toBe(expectedHeader);
    expect(header(restoreSession(stored(handWrite(done10, WRITE_META).session)))).toBe(
      expectedHeader,
    );
  });
});
