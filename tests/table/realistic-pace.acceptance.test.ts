import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { botRandom } from '../../src/engine/bot-random';
import { replayCodeFromWords } from '../../src/engine/deck';
import { legalActions, type Action } from '../../src/engine/hand';
import { Xoshiro128 } from '../../src/engine/seeded-random';
import { decideTag } from '../../src/bots/tag';
import { scheduleBotAction } from '../../src/table/bot-pace';
import {
  applyBotDecision,
  applyUserAction,
  botActionDelayMs,
  botTurn,
  buyIn,
  dealHand,
  nextHand,
  nextStep,
  rebuy,
  resolveSessionConfig,
  seatSession,
  userBusted,
  type TableState,
} from '../../src/table/session';

const BOT_ACTIONS = 200;
/** Decision latencies cycled over the bot actions (§5). */
const LATENCIES = [0, 40, 150, 300, 799];
const MAX_STEPS = 4000;

interface Gap {
  readonly ms: number;
  readonly delay: number;
  readonly latency: number;
  readonly seat: number;
  readonly hand: number;
}
interface Run {
  readonly gaps: readonly Gap[];
  /** Bot actions after which the user was to act, with the timers pending at that moment. */
  readonly userTurnTimers: readonly number[];
}

/** The scripted user: Check when legal, otherwise Call. */
function checkElseCall(table: TableState): Action {
  const actions = table.hand === null ? [] : legalActions(table.hand);
  const pick = actions.find((a) => a.type === 'check') ?? actions.find((a) => a.type === 'call');
  if (pick === undefined) throw new Error('Neither check nor call is legal');
  return pick;
}

/** §5 headless run on the fake clock until `BOT_ACTIONS` bot-action gaps are measured. */
async function realisticRun(): Promise<Run> {
  const gen = new Xoshiro128(0x5eed);
  let t = seatSession({ speed: 'realistic' });
  const gaps: Gap[] = [];
  const userTurnTimers: number[] = [];
  for (let h = 1; gaps.length < BOT_ACTIONS; h++) {
    const next = h === 1 ? t : nextHand(t);
    // The check-or-call user can bust; a rebuy keeps the run going.
    t = dealHand(userBusted(next) ? rebuy(next) : next, replayCodeFromWords([0x9e3779b9, 1, 2, h]));
    for (let step = nextStep(t); step !== 'done'; step = nextStep(t)) {
      if (step === 'user') {
        expect(vi.getTimerCount()).toBe(0);
        const before = Date.now();
        t = applyUserAction(t, checkElseCall(t));
        expect(Date.now()).toBe(before);
        continue;
      }
      const turn = botTurn(t);
      const t0 = Date.now();
      const latency = LATENCIES[gaps.length % LATENCIES.length] ?? 0;
      const delay = botActionDelayMs(t.config.speed, () => gen.nextUint32());
      let applied: Action | null = null;
      scheduleBotAction<Action>({
        delayMs: delay,
        decide: () =>
          new Promise((resolve) =>
            setTimeout(
              () => resolve(decideTag(turn.view, { random: botRandom(turn.seed) })),
              latency,
            ),
          ),
        apply: (action) => {
          applied = action;
        },
        fail: (error) => {
          throw error;
        },
      });
      for (let i = 0; applied === null && i < MAX_STEPS; i++) {
        await vi.advanceTimersToNextTimerAsync();
      }
      if (applied === null) throw new Error(`bot action ${gaps.length + 1} never applied`);
      gaps.push({ ms: Date.now() - t0, delay, latency, seat: turn.view.seat, hand: h });
      t = applyBotDecision(t, turn, applied);
      if (nextStep(t) === 'user') userTurnTimers.push(vi.getTimerCount());
    }
  }
  return { gaps, userTurnTimers };
}

describe('Realistic bot pace (headless, fake clock)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('200 realistic bot actions each wait 0.8 to 3.0 s and spread across the range', async () => {
    const { gaps } = await realisticRun();
    expect(gaps.length).toBeGreaterThanOrEqual(BOT_ACTIONS);
    gaps.forEach((gap, i) => {
      const label = `bot action ${i + 1} (seat ${gap.seat}, hand ${gap.hand}): ${gap.ms} ms`;
      expect(gap.ms, label).toBeGreaterThanOrEqual(800);
      expect(gap.ms, label).toBeLessThanOrEqual(3000);
      expect(gap.ms, label).toBe(Math.max(gap.delay, gap.latency));
    });
    const ms = gaps.map((g) => g.ms);
    expect(new Set(ms).size).toBeGreaterThan(1);
    expect(Math.min(...ms)).toBeLessThan(1200);
    expect(Math.max(...ms)).toBeGreaterThan(2600);
  });

  it("after a bot acts into the user's turn no timer is pending", async () => {
    const { userTurnTimers } = await realisticRun();
    expect(userTurnTimers.length).toBeGreaterThanOrEqual(20);
    expect(userTurnTimers.every((count) => count === 0)).toBe(true);
  });

  it('with every other player all-in only the user acts and no bot step occurs', () => {
    const stake = { smallBet: 4, bigBet: 8 };
    const config = resolveSessionConfig({
      players: 2,
      seats: [
        { seat: 1, name: 'Ava', kind: 'bot', style: 'TAG' },
        { seat: 2, name: 'You', kind: 'user', style: null },
      ],
      userSeat: 2,
      button: 2,
      speed: 'realistic',
    });
    const seated = seatSession(config);
    const table: TableState = {
      ...seated,
      stacks: [
        { seat: 1, stack: 4 },
        { seat: 2, stack: buyIn(stake) },
      ],
    };
    const dealt = dealHand(table, replayCodeFromWords([0x9e3779b9, 1, 2, 3]));
    expect(nextStep(dealt)).toBe('user');
    const ava = dealt.hand?.players.find((p) => p.seat === 1);
    expect(ava?.allIn).toBe(true);
    expect(ava?.stack).toBe(0);

    const call = dealt.hand === null ? [] : legalActions(dealt.hand);
    const action = call.find((a) => a.type === 'call');
    expect(action).toEqual({ seat: 2, type: 'call', amount: 2 });
    const done = applyUserAction(dealt, action as Action);
    expect(nextStep(done)).toBe('done');
    expect(done.hand?.board).toHaveLength(5);
    expect([nextStep(dealt), nextStep(done)]).not.toContain('bot');
  });
});
