import { describe, expect, it } from 'vitest';
import type { Action } from '../../src/engine/hand';
import { botDecisionSeed } from '../../src/engine/bot-random';
import { playerView } from '../../src/engine/player-view';
import { Xoshiro128 } from '../../src/engine/seeded-random';
import type { BetRecord } from '../../src/playtest/bet-record';
import { randomMovePolicy, scriptedPolicy } from '../../src/playtest/policy';
import {
  PLAYTEST_USER_SEAT,
  replayHand,
  replayWithBots,
  runPlaytest,
  type PlayedHand,
} from '../../src/playtest/runner';
import { handleAdviceRequest } from '../../src/table/advice-service';

const TEST_TIMEOUT_MS = 120_000;
const HANDS = 1000;
const SEED = 15; // A-2, as TASK-6.15
const USER_SEED = 2026; // A-2
const BLUFF_REASONS = ['continuation-bet bluff', 'semi-bluff', 'river bluff'] as const;

interface Run {
  readonly hands: readonly PlayedHand[];
  readonly bluffs: readonly BetRecord[];
}

let run: Run | undefined;

/** 1,000 cash Mixed 6-max hands, seat 1 on random legal moves from one shared generator, with every bot bet
 *  record (memoised: SPEC-01 and SPEC-02 share it). */
function recorded(): Run {
  if (run !== undefined) return run;
  const rng = new Xoshiro128(USER_SEED);
  const hands: PlayedHand[] = [];
  const bets: BetRecord[] = [];
  const summary = runPlaytest(
    { hands: HANDS, seed: SEED, size: 6, lineUp: 'Mixed', userPolicy: () => randomMovePolicy(rng) },
    (hand) => hands.push(hand),
    { onBet: (bet) => bets.push(bet) },
  );
  expect(summary.violations).toBe(0);
  expect(hands).toHaveLength(HANDS);
  run = { hands, bluffs: bets.filter((b) => b.reason !== 'value') };
  return run;
}

const handOf = (hands: readonly PlayedHand[], bluff: BetRecord) =>
  hands[bluff.hand - 1] as PlayedHand;

describe('TASK-16.11 bluff replay', () => {
  it(
    "replaying 1,000 seeded Mixed 6-max hands with the user's recorded actions reproduces every bot action, bluffs included",
    () => {
      const { hands, bluffs } = recorded();
      const replays = new Map<number, PlayedHand>();
      let userAndBotHands = 0;
      for (const hand of hands) {
        const { record } = hand;
        const user = record.actions.filter((a) => a.seat === PLAYTEST_USER_SEAT);
        const replay = replayWithBots(record, hand.lineUp, scriptedPolicy(user));
        const label = `hand ${hand.number}`;
        expect(replay.violations, label).toBe(0);
        expect(replay.record.actions, label).toEqual(record.actions);
        expect(replay.final.result, label).toEqual(hand.final.result);
        replays.set(hand.number, replay);
        if (user.length > 0 && user.length < record.actions.length) userAndBotHands++;
      }
      expect(userAndBotHands).toBeGreaterThanOrEqual(100);
      for (const reason of BLUFF_REASONS) {
        expect(bluffs.filter((b) => b.reason === reason).length, reason).toBeGreaterThanOrEqual(1);
      }
      for (const bluff of bluffs) {
        const label = `hand ${bluff.hand} action ${bluff.actionNumber}`;
        const original = handOf(hands, bluff).record.actions[bluff.actionNumber - 1];
        const replayed = replays.get(bluff.hand)?.record.actions[bluff.actionNumber - 1];
        expect(original, label).toEqual(bluff.action);
        expect(replayed, label).toEqual(bluff.action);
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    "the app's bot worker makes every recorded bluff again from the replay code and the hand so far",
    () => {
      const { hands, bluffs } = recorded();
      expect(bluffs.length).toBeGreaterThanOrEqual(3);
      for (const bluff of bluffs) {
        const label = `hand ${bluff.hand} action ${bluff.actionNumber}`;
        const { record } = handOf(hands, bluff);
        const state = replayHand({
          ...record,
          actions: record.actions.slice(0, bluff.actionNumber - 1),
        });
        expect(state.toAct, label).toBe(bluff.seat);
        const view = playerView(state, bluff.seat);
        const response = handleAdviceRequest({
          id: 1,
          kind: 'bot',
          view,
          style: bluff.style,
          seed: botDecisionSeed(record.replayCode, view),
        });
        expect(response.ok, label).toBe(true);
        expect(response.ok && (response.value as Action), label).toEqual(bluff.action);
      }
    },
    TEST_TIMEOUT_MS,
  );
});
