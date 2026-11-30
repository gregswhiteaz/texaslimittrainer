import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  applyAction,
  createHand,
  forceFold,
  legalActions,
  type Action,
  type HandConfig,
  type HandState,
} from '../../src/engine/hand';
import { playerView } from '../../src/engine/player-view';
import {
  HANDS_PER_LEVEL,
  handsToNextLevel,
  SIT_AND_GO_LEVELS,
  SIT_AND_GO_STARTING_CHIPS,
  sitAndGoLevel,
  sitAndGoStakes,
} from '../../src/engine/sit-and-go';
import {
  DEFAULT_SESSION_CONFIG,
  handStakes,
  seatSession,
  stakesFor,
  tableLevel,
} from '../../src/table/session';

const LEVEL_1 = { smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 };
const DECK = Array.from({ length: 52 }, (_, i) => i);
const BASE: HandConfig = {
  stakes: LEVEL_1,
  seats: [1, 2, 3, 4, 5, 6].map((seat) => ({ seat, stack: 1500 })),
  button: 1,
  deck: DECK,
};

const hand = (extra: Record<string, unknown>): HandState =>
  createHand({ ...BASE, ...extra } as HandConfig);

function act(state: HandState, type: Action['type']): HandState {
  const action = legalActions(state).find((a) => a.type === type);
  if (action === undefined) throw new Error(`Cannot ${type}`);
  const result = applyAction(state, action);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

describe('sit-and-go engine', () => {
  it('createHand defaults to cash and validates game type and level', () => {
    const cash = createHand(BASE);
    expect([cash.gameType, cash.level]).toEqual(['cash', null]);
    const explicit = hand({ gameType: 'cash', level: null });
    expect([explicit.gameType, explicit.level]).toEqual(['cash', null]);
    const sng = hand({ gameType: 'sit-and-go', level: 3 });
    expect([sng.gameType, sng.level]).toEqual(['sit-and-go', 3]);

    expect(() => hand({ gameType: 'poker' })).toThrow(new RangeError('Invalid game type'));
    expect(() => hand({ gameType: 'cash', level: 1 })).toThrow(new RangeError('Invalid level'));
    for (const level of [undefined, null, 0, -1, 1.5, '1', 2 ** 53]) {
      expect(() => hand({ gameType: 'sit-and-go', level }), String(level)).toThrow(
        new RangeError('Invalid level'),
      );
    }
    expect(() => hand({ gameType: 'poker', deck: DECK.slice(1) })).toThrow(
      new RangeError('Deck must hold each of the 52 cards exactly once'),
    );

    const called = act(sng, 'call');
    const raised = act(called, 'raise');
    const folded = forceFold(raised, raised.toAct as number);
    for (const state of [called, raised, folded]) {
      expect([state.gameType, state.level]).toEqual(['sit-and-go', 3]);
    }
  });

  it('playerView copies game type and level', () => {
    const state = hand({ gameType: 'sit-and-go', level: 2 });
    const acting = playerView(state, state.toAct as number);
    const other = playerView(state, 1);
    expect(acting.legalActions).not.toEqual([]);
    expect(other.legalActions).toEqual([]);
    for (const view of [acting, other]) {
      expect([view.gameType, view.level]).toEqual(['sit-and-go', 2]);
    }
    const cash = playerView(createHand(BASE), 1);
    expect([cash.gameType, cash.level]).toEqual(['cash', null]);

    const before = structuredClone(state);
    (acting.stakes as { bigBet: number }).bigBet = 1;
    (acting.board as number[]).push(0);
    (acting.players[0] as { stack: number }).stack = 0;
    expect(state).toEqual(before);
  });

  it('sitAndGoStakes reads the level schedule and stays at the last level', () => {
    expect(SIT_AND_GO_STARTING_CHIPS).toBe(1500);
    expect(SIT_AND_GO_LEVELS).toHaveLength(10);
    expect(Object.isFrozen(SIT_AND_GO_LEVELS)).toBe(true);
    expect(Object.isFrozen(SIT_AND_GO_LEVELS[0])).toBe(true);
    expect(sitAndGoStakes(1)).toEqual(LEVEL_1);
    const last = SIT_AND_GO_LEVELS.at(-1);
    expect(sitAndGoStakes(2)).toBe(SIT_AND_GO_LEVELS[1]);
    expect(sitAndGoStakes(10)).toBe(last);
    expect(sitAndGoStakes(11)).toBe(last);
    expect(sitAndGoStakes(1000)).toBe(last);
    for (const level of [0, -1, 1.5, NaN, 2 ** 53]) {
      expect(() => sitAndGoStakes(level), String(level)).toThrow(new RangeError('Invalid level'));
    }

    expect(tableLevel(seatSession({ gameType: 'sit-and-go' }).config)).toBe(1);
    expect(tableLevel(DEFAULT_SESSION_CONFIG)).toBeNull();
  });

  it('the level schedule has the 10 published levels and sitAndGoLevel maps hands to levels', () => {
    const bets = [20, 30, 40, 60, 100, 150, 200, 300, 400, 600];
    expect(SIT_AND_GO_LEVELS).toEqual(
      bets.map((smallBet) => ({
        smallBlind: smallBet / 2,
        bigBlind: smallBet,
        smallBet,
        bigBet: 2 * smallBet,
      })),
    );
    for (const stakes of SIT_AND_GO_LEVELS) {
      expect(Object.isFrozen(stakes)).toBe(true);
      expect(stakes.smallBlind * 2).toBe(stakes.bigBlind);
      expect(stakes.bigBlind).toBe(stakes.smallBet);
      expect(stakes.bigBet).toBe(2 * stakes.smallBet);
    }
    expect(HANDS_PER_LEVEL).toBe(10);
    for (const [hand, level] of [
      [1, 1],
      [10, 1],
      [11, 2],
      [20, 2],
      [21, 3],
      [24, 3],
      [90, 9],
      [91, 10],
      [100, 10],
      [101, 10],
      [150, 10],
      [1e9, 10],
    ] as const) {
      expect(sitAndGoLevel(hand), String(hand)).toBe(level);
    }
    for (const hand of [0, -1, 1.5, NaN, 2 ** 53]) {
      expect(() => sitAndGoLevel(hand), String(hand)).toThrow(
        new RangeError('Invalid hand number'),
      );
    }
    expect(sitAndGoStakes(11)).toEqual(sitAndGoStakes(10));

    const sng = seatSession({ gameType: 'sit-and-go' }).config;
    expect(tableLevel(sng, 11)).toBe(2);
    expect(tableLevel(sng, 150)).toBe(10);
    expect(handStakes(sng, 24)).toBe(SIT_AND_GO_LEVELS[2]);
    expect(tableLevel(DEFAULT_SESSION_CONFIG, 50)).toBeNull();
    expect(handStakes(DEFAULT_SESSION_CONFIG, 50)).toEqual(stakesFor(DEFAULT_SESSION_CONFIG.stake));
  });

  it('handsToNextLevel counts the hands left in the current level', () => {
    for (const [hand, remaining] of [
      [1, 10],
      [9, 2],
      [10, 1],
      [11, 10],
      [21, 10],
      [24, 7],
      [25, 6],
      [30, 1],
      [31, 10],
      [81, 10],
      [90, 1],
      [91, null],
      [100, null],
      [1e9, null],
    ] as const) {
      expect(handsToNextLevel(hand), String(hand)).toBe(remaining);
    }
    for (const hand of [0, -1, 1.5, NaN]) {
      expect(() => handsToNextLevel(hand), String(hand)).toThrow(
        new RangeError('Invalid hand number'),
      );
    }
    const source = readFileSync(new URL('../../src/engine/sit-and-go.ts', import.meta.url), 'utf8');
    expect(source.match(/^import .*$/gm)).toEqual(["import type { Stakes } from './hand';"]);
  });
});
