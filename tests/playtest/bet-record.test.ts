// TASK-16.2: betRecord field rules at the edges, the sink plumbing, and traced = action-only bot decisions.
import { describe, expect, it } from 'vitest';
import { decideStyle, decideStyleTraced } from '../../src/bots/decide';
import type { StyleName } from '../../src/bots/style';
import { decideTag, decideTagTraced } from '../../src/bots/tag';
import { botRandom } from '../../src/engine/bot-random';
import type { Card } from '../../src/engine/cards';
import { applyAction, createHand, type Action, type SeatNumber } from '../../src/engine/hand';
import { checkStep } from '../../src/engine/invariants';
import { playerView, type PlayerView } from '../../src/engine/player-view';
import { betRecord, type BetRecord } from '../../src/playtest/bet-record';
import { BluffCheck, EMPTY_BLUFF_TALLY } from '../../src/playtest/bluff-check';
import { seededTagPolicy } from '../../src/playtest/policy';
import {
  handReplayCode,
  playHand,
  runPlaytest,
  type PlaytestEngine,
} from '../../src/playtest/runner';

const STAKES_4_8 = { smallBlind: 2, bigBlind: 4, smallBet: 4, bigBet: 8 };
const DECK: readonly Card[] = Array.from({ length: 52 }, (_, i) => i);
const STYLES: readonly StyleName[] = ['TAG', 'Calling station', 'Maniac', 'Rock'];

type Step = [SeatNumber, Action['type'], number?];

/** Button 1 at 6 seats (SB 2, BB 3, UTG 4): seat's view after `steps`. */
function viewAfter(steps: Step[], seat: SeatNumber): PlayerView {
  let state = createHand({
    stakes: STAKES_4_8,
    seats: [1, 2, 3, 4, 5, 6].map((s) => ({ seat: s as SeatNumber, stack: 160 })),
    button: 1,
    deck: DECK,
  });
  for (const [s, type, amount] of steps) {
    const action = (amount === undefined ? { seat: s, type } : { seat: s, type, amount }) as Action;
    const result = applyAction(state, action);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  return playerView(state, seat);
}

const valueTrace = (view: PlayerView, action: Action) => ({
  view,
  style: 'TAG' as const,
  decision: { action, value: action, bluff: null },
});

describe('TASK-16.2 betRecord', () => {
  it('betRecord fields and sink plumbing', () => {
    // (a) The first preflop raiser: the big blind counts as one bet.
    const preflop = viewAfter([], 4);
    const raise: Action = { seat: 4, type: 'raise', amount: 8 };
    expect(betRecord(3, 1, valueTrace(preflop, raise))).toEqual({
      hand: 3,
      actionNumber: 1,
      seat: 4,
      style: 'TAG',
      street: 'preflop',
      action: raise,
      reason: 'value',
      handClass: null,
      liveOpponents: 5,
      betsOnStreet: 1,
      checkedThisStreet: false,
      valueDecision: 'raise',
      foldChance: null,
      breakEvenFoldRate: null,
    });

    // (b) A flop check-raise.
    const flop = viewAfter(
      [
        [4, 'call', 4],
        [5, 'fold'],
        [6, 'fold'],
        [1, 'fold'],
        [2, 'call', 2],
        [3, 'check'],
        [2, 'check'],
        [3, 'bet', 4],
        [4, 'fold'],
      ],
      2,
    );
    const checkRaise = betRecord(1, 10, valueTrace(flop, { seat: 2, type: 'raise', amount: 8 }));
    expect(checkRaise).toMatchObject({
      street: 'flop',
      checkedThisStreet: true,
      betsOnStreet: 1,
      liveOpponents: 1,
    });
    expect(checkRaise.handClass).not.toBeNull();

    // (c) Not a bet or raise.
    expect(() =>
      betRecord(1, 1, valueTrace(preflop, { seat: 4, type: 'call', amount: 4 })),
    ).toThrow(new RangeError('Not a bet or raise'));

    // (d) A custom factory that ignores the sink records nothing; the default all-TAG factory records every seat.
    const ignored: BetRecord[] = [];
    runPlaytest({ hands: 30, seed: 42, size: 6 }, undefined, {
      makePolicy: (code) => seededTagPolicy(code),
      onBet: (r) => ignored.push(r),
    });
    expect(ignored).toEqual([]);
    const all: BetRecord[] = [];
    runPlaytest({ hands: 30, seed: 42, size: 6 }, undefined, { onBet: (r) => all.push(r) });
    expect(all.some((r) => r.seat === 1)).toBe(true);
    expect(all.every((r) => r.style === 'TAG')).toBe(true);

    // (e) A userPolicy seat is never recorded, though it bets.
    let userBets = 0;
    const withUser: BetRecord[] = [];
    runPlaytest(
      {
        hands: 30,
        seed: 42,
        size: 6,
        userPolicy: (code) => {
          const policy = seededTagPolicy(code);
          return (view) => {
            const action = policy(view);
            if (action.type === 'bet' || action.type === 'raise') userBets++;
            return action;
          };
        },
      },
      undefined,
      { onBet: (r) => withUser.push(r) },
    );
    expect(userBets).toBeGreaterThan(0);
    expect(withUser.length).toBeGreaterThan(0);
    expect(withUser.some((r) => r.seat === 1)).toBe(false);

    // (f) An engine-rejected bet or raise is not recorded.
    let rejected = 0;
    const engine: PlaytestEngine = {
      createHand,
      applyAction: (state, action) => {
        if (action.type !== 'bet' && action.type !== 'raise') return applyAction(state, action);
        rejected++;
        return { ok: false, error: { code: 'illegal-action', message: 'stub rejects bets' } };
      },
    };
    const rejectedRecords: BetRecord[] = [];
    for (let n = 1; n <= 10; n++) {
      playHand(handReplayCode(42, n), 6, 1, n, {
        engine,
        onAction: (step) => checkStep(step),
        onBet: (r) => rejectedRecords.push(r),
      });
    }
    expect(rejected).toBeGreaterThan(0);
    expect(rejectedRecords).toEqual([]);
  });

  it('traced decisions equal the action-only decisions', () => {
    const views: PlayerView[] = [];
    runPlaytest({ hands: 40, seed: 42, size: 6, lineUp: 'Mixed' }, undefined, {
      onAction: (step, view) => {
        views.push(view as PlayerView);
        return checkStep(step);
      },
    });
    let bluffs = 0;
    const agree = (view: PlayerView, style: StyleName, seed: number) => {
      const plain = botRandom(seed);
      const traced = botRandom(seed);
      const decision = decideStyleTraced(view, style, traced);
      expect(decision.action).toEqual(decideStyle(view, style, plain));
      // Same draws consumed: the generators stay in step.
      expect(traced.nextUint32()).toBe(plain.nextUint32());
      if (decision.bluff === null) expect(decision.value).toEqual(decision.action);
      else bluffs++;
    };
    views.forEach((view, i) => {
      for (const style of STYLES) agree(view, style, i);
      expect(decideTagTraced(view).action).toEqual(decideTag(view));
      // River views get more seeds so the bluff path is exercised too.
      if (view.street === 'river') for (let seed = 1; seed <= 20; seed++) agree(view, 'TAG', seed);
    });
    expect(bluffs).toBeGreaterThan(0);
  }, 60_000);

  it('a traced bluff that is not a bet or raise is recorded but not tallied', () => {
    // TASK-16.10 A-5: a bluff rule's call reaches the audit as a record but never the bluff tallies.
    const preflop = viewAfter([], 4);
    const call: Action = { seat: 4, type: 'call', amount: 4 };
    const traced = {
      view: preflop,
      style: 'TAG' as const,
      decision: {
        action: call,
        value: call,
        bluff: { reason: 'semi-bluff' as const, breakEvenFoldRate: 0 },
      },
    };
    const record = betRecord(1, 1, traced);
    expect(record.action.type).toBe('call');
    expect(record.reason).toBe('semi-bluff');
    expect(() => betRecord(1, 1, valueTrace(preflop, call))).toThrow(
      new RangeError('Not a bet or raise'),
    );

    // A hand whose own tally is empty (no flop raiser heads-up), fed the call record.
    let n = 1;
    let hand = playHand(handReplayCode(42, n), 6, 1, n);
    const emptyAlone = () => {
      const plain = new BluffCheck();
      plain.add(hand);
      return plain.tallies().get('TAG');
    };
    while (n < 50 && JSON.stringify(emptyAlone()) !== JSON.stringify(EMPTY_BLUFF_TALLY)) {
      n++;
      hand = playHand(handReplayCode(42, n), 6, 1, n);
    }
    expect(emptyAlone()).toEqual(EMPTY_BLUFF_TALLY);
    const check = new BluffCheck();
    check.onBet({ ...record, hand: n });
    check.add(hand);
    expect(check.tallies().get('TAG')).toEqual(EMPTY_BLUFF_TALLY);
  });
});
