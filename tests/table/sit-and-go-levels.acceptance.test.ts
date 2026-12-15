import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHORT_STACK_NOTE } from '../../src/advice/explanations';
import type { Recommendation } from '../../src/advice/recommend';
import { replayCodeFromWords, type ReplayCode } from '../../src/engine/deck';
import {
  applyAction,
  legalActions,
  type Action,
  type HandState,
  type SeatNumber,
  type Stakes,
} from '../../src/engine/hand';
import { playerView } from '../../src/engine/player-view';
import { sitAndGoStakes } from '../../src/engine/sit-and-go';
import { handleAdviceRequest } from '../../src/table/advice-service';
import { handRecord, parseHandRecord } from '../../src/table/hand-record';
import {
  DEFAULT_SESSION_CONFIG,
  applyBotDecision,
  applyUserAction,
  botTurn,
  completedHand,
  type CompletedHand,
  dealHand,
  nextHand,
  nextStep,
  seatSession,
  type SessionConfig,
  type TableState,
} from '../../src/table/session';
import { parseSessionRecord, restoreSession, sessionRecord } from '../../src/table/session-record';
import { resumeSummary, tableView } from '../../src/table/table-view';
import { checkOrCall } from '../support/session-play';

const SESSION_ID = '0123456789abcdef0123456789abcdef';
const STARTED = new Date('2026-11-30T10:00:00Z');
const META = { sessionId: SESSION_ID, startedAt: STARTED, updatedAt: STARTED };
/** Replay words [26, 1, 2, hand]: with the user folding, this 10-player sit-and-go deals all 100 hands. */
// TASK-16.1: words 12 -> 13; TAG's river bluffs bust the user before hand 90 with 12.
// TASK-16.5: words 13 -> 26; with TAG's bluff factors words 13-25 end the sit-and-go before hand 92.
const codeFor = (hand: number): ReplayCode => replayCodeFromWords([26, 1, 2, hand]);
const CODE = replayCodeFromWords([5, 11, 2, 3]);

/** Blinds · small/big bet of each level, by block of 10 hands. */
const SCHEDULE = [
  [10, 20, 20, 40],
  [15, 30, 30, 60],
  [20, 40, 40, 80],
  [30, 60, 60, 120],
  [50, 100, 100, 200],
  [75, 150, 150, 300],
  [100, 200, 200, 400],
  [150, 300, 300, 600],
  [200, 400, 400, 800],
  [300, 600, 600, 1200],
].map(
  ([smallBlind, bigBlind, smallBet, bigBet]) =>
    ({ smallBlind, bigBlind, smallBet, bigBet }) as Stakes,
);

/** One bot action as the app takes it: the advice worker's answer for the turn's style and seed. */
function appBot(table: TableState): TableState {
  const turn = botTurn(table);
  const { view, style, seed } = turn;
  const response = handleAdviceRequest({ id: 1, kind: 'bot', view, style, seed });
  if (!response.ok) throw new Error(response.error.message);
  return applyBotDecision(table, turn, response.value as Action);
}

/** The user folds when facing a bet, else checks. */
function fold(hand: HandState): Action {
  const legal = legalActions(hand);
  return legal.find((a) => a.type === 'fold') ?? (legal.find((a) => a.type === 'check') as Action);
}

/** Deals `table`'s next hand with `code` and plays it to the end: bots as the app, the user folding. */
function playFolding(table: TableState, code: ReplayCode): TableState {
  let t = dealHand(table, code);
  for (let guard = 0; guard < 500; guard++) {
    const step = nextStep(t);
    if (step === 'done') return t;
    t = step === 'user' ? applyUserAction(t, fold(t.hand as HandState)) : appBot(t);
  }
  throw new Error('Hand did not finish');
}

/** The table restored from a session record of `config` after `handsPlayed` completed hands, with `stacks`
 *  (ascending seats) and `button`. The record goes through JSON as it would through storage. */
function restoredAfter(
  config: Partial<SessionConfig>,
  handsPlayed: number,
  stacks?: readonly number[],
  button?: number,
): TableState {
  const seated = seatSession(config);
  const table: TableState = {
    ...seated,
    stacks:
      stacks === undefined
        ? seated.stacks
        : seated.stacks.map(({ seat }, i) => ({ seat, stack: stacks[i] as number })),
    button: (button ?? seated.button) as SeatNumber,
    handNumber: handsPlayed + 1,
  };
  return restoreSession(JSON.parse(JSON.stringify(sessionRecord(table, META))));
}

/** The small- and big-blind amounts posted in `hand`, in order. */
const blinds = (hand: HandState): [string, number][] =>
  hand.actions.slice(0, 2).map((a) => [a.type, a.amount]);

describe('sit-and-go levels acceptance', () => {
  it("a sit-and-go that lasts 100 hands plays each block of 10 hands at the next level's limits", () => {
    let table = seatSession({ gameType: 'sit-and-go', players: 10 });
    let shortBlinds = 0;
    for (let h = 1; h <= 100; h++) {
      expect(nextStep(table), `before hand ${h}`).toBe('deal');
      expect(table.handNumber).toBe(h);
      const before = new Map(table.stacks.map((s) => [s.seat, s.stack]));
      const done = playFolding(table, codeFor(h));
      const hand = done.hand as HandState;
      const level = Math.ceil(h / 10);
      expect(hand.level, `hand ${h}`).toBe(level);
      expect(hand.stakes, `hand ${h}`).toEqual(SCHEDULE[level - 1]);
      const [sb, bb] = hand.actions;
      expect(sb?.type).toBe('small-blind');
      expect(bb?.type).toBe('big-blind');
      const expected = SCHEDULE[level - 1] as Stakes;
      // Each blind is the level's; a poster with less posts its whole stack.
      expect(sb?.amount).toBe(expected.smallBlind);
      expect(bb?.amount).toBe(expected.bigBlind);
      expect(sb?.added).toBe(Math.min(expected.smallBlind, before.get(sb?.seat as number) ?? 0));
      expect(bb?.added).toBe(Math.min(expected.bigBlind, before.get(bb?.seat as number) ?? 0));
      if (sb !== undefined && sb.added < sb.amount) shortBlinds++;
      if (bb !== undefined && bb.added < bb.amount) shortBlinds++;
      table = nextHand(done);
    }
    expect(table.handNumber).toBe(101);
    expect(nextStep(table)).toBe('deal');
    expect(table.stakes).toEqual(SCHEDULE[9]);
    // The pinned run includes blinds posted all-in for less than the level's blind.
    expect(shortBlinds).toBeGreaterThan(0);
  });

  it('hand 11 posts blinds 15 and 30 and bets 60 on the turn', () => {
    const table = restoredAfter(
      { gameType: 'sit-and-go' },
      10,
      [1400, 1500, 1600, 1500, 1500, 1500],
    );
    expect(table.handNumber).toBe(11);
    expect(table.stakes).toEqual(SCHEDULE[1]);
    let hand = dealHand(table, CODE).hand as HandState;
    expect(blinds(hand)).toEqual([
      ['small-blind', 15],
      ['big-blind', 30],
    ]);
    expect(hand.stakes.bigBet).toBe(60);
    expect(hand.level).toBe(2);
    // Every seat checks or calls until the turn's first decision.
    while (hand.street !== 'turn') {
      const applied = applyAction(hand, checkOrCall(hand));
      if (!applied.ok) throw new Error(applied.error.message);
      hand = applied.state;
    }
    const bet = legalActions(hand).find((a) => a.type === 'bet');
    expect(bet).toMatchObject({ type: 'bet', amount: 60 });
  });

  it('hands 101 and 150 stay at 600/1,200 with blinds 300 and 600', () => {
    for (const handsPlayed of [100, 149]) {
      const table = restoredAfter(
        { gameType: 'sit-and-go' },
        handsPlayed,
        [0, 0, 0, 4000, 3000, 2000],
        4,
      );
      expect(table.handNumber).toBe(handsPlayed + 1);
      const hand = dealHand(table, CODE).hand as HandState;
      expect(hand.stakes).toEqual({ smallBlind: 300, bigBlind: 600, smallBet: 600, bigBet: 1200 });
      expect(hand.level).toBe(10);
      expect(blinds(hand)).toEqual([
        ['small-blind', 300],
        ['big-blind', 600],
      ]);
    }
  });

  it('a level-3 hand record holds level 3 with limits 40/80', () => {
    const done = playFolding(restoredAfter({ gameType: 'sit-and-go' }, 22), CODE);
    const completedAt = new Date('2026-11-30T11:00:00Z');
    const record = parseHandRecord(
      JSON.parse(
        JSON.stringify(
          handRecord(completedHand(done) as CompletedHand, {
            sessionId: SESSION_ID,
            handNumber: 23,
            config: done.config,
            completedAt,
          }),
        ),
      ),
    );
    expect(record.level).toBe(3);
    expect(record.stake).toEqual({ smallBet: 40, bigBet: 80 });
    expect(record.stakes).toEqual({ smallBlind: 20, bigBlind: 40, smallBet: 40, bigBet: 80 });

    const cash = playFolding(restoredAfter(DEFAULT_SESSION_CONFIG, 22), CODE);
    const cashRecord = parseHandRecord(
      handRecord(completedHand(cash) as CompletedHand, {
        sessionId: SESSION_ID,
        handNumber: 23,
        config: cash.config,
        completedAt,
      }),
    );
    expect(cashRecord.level).toBeNull();
    expect(cashRecord.stake).toEqual(DEFAULT_SESSION_CONFIG.stake);
  });

  it('790 chips gets the short-stack note at level 3 but not at level 2', () => {
    const cases = [
      { handsPlayed: 20, level: 3, bigBet: 80, note: true },
      { handsPlayed: 10, level: 2, bigBet: 60, note: false },
    ];
    for (const { handsPlayed, level, bigBet, note } of cases) {
      // The user (seat 5) has 790 chips on the button, so posts no blind.
      const table = restoredAfter(
        { gameType: 'sit-and-go' },
        handsPlayed,
        [1500, 1500, 1500, 1500, 790, 1500],
        5,
      );
      let t = dealHand(table, CODE);
      while (nextStep(t) === 'bot') t = appBot(t);
      expect(nextStep(t)).toBe('user');
      const view = playerView(t.hand as HandState, 5);
      expect(view.level).toBe(level);
      expect(view.stakes.bigBet).toBe(bigBet);
      expect(view.players.find((p) => p.seat === 5)?.stack).toBe(790);
      const response = handleAdviceRequest({ id: 1, kind: 'recommend', view });
      if (!response.ok) throw new Error(response.error.message);
      const recommendation = response.value as Recommendation;
      if (note) {
        expect(recommendation.shortStackNote).toBe(SHORT_STACK_NOTE);
      } else {
        expect('shortStackNote' in recommendation).toBe(false);
      }
    }
  });

  it('the stored session record holds the live level and resumes at it', () => {
    const seated = seatSession({ gameType: 'sit-and-go' });
    const record = parseSessionRecord(
      JSON.parse(JSON.stringify(sessionRecord({ ...seated, handNumber: 21 }, META))),
    );
    expect(record.level).toBe(3);
    const resumed = dealHand(restoreSession(record), CODE).hand as HandState;
    expect(resumed.stakes).toEqual(sitAndGoStakes(3));
    expect(resumed.stakes).toMatchObject({ smallBet: 40, bigBet: 80 });
    expect(resumed.level).toBe(3);

    for (const [handNumber, level] of [
      [1, 1],
      [11, 2],
      [101, 10],
    ] as const) {
      expect(sessionRecord({ ...seated, handNumber }, META).level, `hand ${handNumber}`).toBe(
        level,
      );
    }
    expect(sessionRecord({ ...seatSession(), handNumber: 21 }, META).level).toBeNull();

    for (const file of ['session-record.ts', 'hand-record.ts']) {
      const source = readFileSync(new URL(`../../src/table/${file}`, import.meta.url), 'utf8');
      expect(source, file).not.toContain('? 1 : null');
    }
  });

  it("the header and Resume limits show the current level's limits", () => {
    const seated = seatSession({ gameType: 'sit-and-go' });
    expect(tableView({ ...seated, handNumber: 24 }).header).toBe(
      'Sit-and-go · 6 players · Level 3 · 40/80 · 7 hands to next level · Hand #24',
    );
    expect(resumeSummary(sessionRecord({ ...seated, handNumber: 31 }, META))).toBe(
      'Sit-and-go · 6 players · Level 4 · 30 hands · paused',
    );
    expect(tableView({ ...seatSession(), handNumber: 24 }).header).toBe(
      'Cash · 6 players · $4/$8 · Hand #24',
    );
  });
});
