import { afterEach, describe, expect, it, vi } from 'vitest';
import { botRandom } from '../../src/engine/bot-random';
import { replayCodeFromWords } from '../../src/engine/deck';
import { legalActions, type Action } from '../../src/engine/hand';
import { Xoshiro128 } from '../../src/engine/seeded-random';
import { decideTag } from '../../src/bots/tag';
import { scheduleBotAction } from '../../src/table/bot-pace';
import {
  applyBotDecision,
  applyUserAction,
  assertSessionConfig,
  botActionDelayMs,
  botTurn,
  dealHand,
  DEFAULT_SESSION_CONFIG,
  nextHand,
  nextStep,
  realisticDelayMs,
  REALISTIC_MAX_DELAY_MS,
  REALISTIC_MIN_DELAY_MS,
  rebuy,
  seatSession,
  SPEEDS,
  userBusted,
  type Speed,
  type TableState,
} from '../../src/table/session';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function checkElseCall(table: TableState): Action {
  const actions = table.hand === null ? [] : legalActions(table.hand);
  const pick = actions.find((a) => a.type === 'check') ?? actions.find((a) => a.type === 'call');
  if (pick === undefined) throw new Error('Neither check nor call is legal');
  return pick;
}

/** Plays `hands` hands at `speed` through scheduleBotAction on the fake clock; returns each hand's
 *  actions, board and result, and the number of bot actions. */
async function playHands(
  speed: Speed,
  hands: number,
  nextWord: () => number,
): Promise<{ played: unknown[]; botActions: number }> {
  vi.useFakeTimers();
  let t = seatSession({ speed });
  const played: unknown[] = [];
  let botActions = 0;
  for (let h = 1; h <= hands; h++) {
    const next = h === 1 ? t : nextHand(t);
    t = dealHand(userBusted(next) ? rebuy(next) : next, replayCodeFromWords([0x9e3779b9, 1, 2, h]));
    for (let step = nextStep(t); step !== 'done'; step = nextStep(t)) {
      if (step === 'user') {
        t = applyUserAction(t, checkElseCall(t));
        continue;
      }
      const turn = botTurn(t);
      let applied: Action | null = null;
      scheduleBotAction<Action>({
        delayMs: botActionDelayMs(t.config.speed, nextWord),
        decide: () => Promise.resolve(decideTag(turn.view, { random: botRandom(turn.seed) })),
        apply: (action) => {
          applied = action;
        },
        fail: (error) => {
          throw error;
        },
      });
      await vi.runAllTimersAsync();
      if (applied === null) throw new Error('bot action never applied');
      t = applyBotDecision(t, turn, applied);
      botActions += 1;
    }
    const { actions, board, result } = t.hand ?? {};
    played.push({ actions, board, result });
  }
  vi.useRealTimers();
  return { played, botActions };
}

describe('Realistic speed', () => {
  it('the realistic draw covers 800 to 2900 whole ms and rapid draws nothing', () => {
    expect(REALISTIC_MIN_DELAY_MS).toBe(800);
    expect(REALISTIC_MAX_DELAY_MS).toBe(2900);
    expect(realisticDelayMs(0)).toBe(800);
    expect(realisticDelayMs(0x80000000)).toBe(1850);
    expect(realisticDelayMs(0xffffffff)).toBe(2900);
    for (const word of [0, 1, 12345, 0x7fffffff, 0x80000000, 0xfffffffe, 0xffffffff]) {
      expect(Number.isInteger(realisticDelayMs(word))).toBe(true);
    }
    expect(() => realisticDelayMs(-1)).toThrow(RangeError);
    expect(() => realisticDelayMs(2 ** 32)).toThrow(RangeError);
    expect(() => realisticDelayMs(1.5)).toThrow(
      new RangeError('Delay word must be an integer from 0 to 4294967295, got 1.5'),
    );

    expect(botActionDelayMs('realistic', () => 0)).toBe(800);
    const spy = vi.fn(() => 0);
    expect(botActionDelayMs('rapid', spy)).toBe(0);
    expect(spy).not.toHaveBeenCalled();

    const random = vi.spyOn(globalThis.crypto, 'getRandomValues');
    const delay = botActionDelayMs('realistic');
    expect(random).toHaveBeenCalledOnce();
    const [array] = random.mock.calls[0] ?? [];
    expect(array).toBeInstanceOf(Uint32Array);
    expect((array as Uint32Array).length).toBe(1);
    expect(Number.isInteger(delay)).toBe(true);
    expect(delay).toBeGreaterThanOrEqual(800);
    expect(delay).toBeLessThanOrEqual(2900);

    expect(SPEEDS).toEqual(['rapid', 'realistic']);
    expect(seatSession({ speed: 'realistic' }).config.speed).toBe('realistic');
    expect(() => assertSessionConfig({ ...DEFAULT_SESSION_CONFIG, speed: 'fast' })).toThrow(
      RangeError,
    );
  });

  it('realistic and rapid play the same hands from the same replay codes', async () => {
    const rapid = await playHands('rapid', 10, () => {
      throw new Error('Rapid draws no delay');
    });
    const gen = new Xoshiro128(1);
    let draws = 0;
    const realistic = await playHands('realistic', 10, () => {
      draws += 1;
      return gen.nextUint32();
    });
    expect(realistic.played).toEqual(rapid.played);
    expect(realistic.botActions).toBe(rapid.botActions);
    expect(realistic.botActions).toBeGreaterThan(0);
    expect(draws).toBe(realistic.botActions);
  });
});
