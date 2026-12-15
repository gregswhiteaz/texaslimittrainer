import { describe, expect, it } from 'vitest';
import { recommend } from '../../src/advice/recommend';
import { MANIAC_STYLE, decideManiac, decideManiacTraced } from '../../src/bots/maniac';
import { BOT_ADVICE, BOT_EQUITY, decideTag } from '../../src/bots/tag';
import { botDecisionSeed, botRandom } from '../../src/engine/bot-random';
import type { Action } from '../../src/engine/hand';
import type { PlayerView } from '../../src/engine/player-view';
import { randomMovePolicy, seatGenerator, seededTagPolicy } from '../../src/playtest/policy';
import { runPlaytest } from '../../src/playtest/runner';

const TEST_TIMEOUT_MS = 120_000;
const SLOW = process.env.TLH_SLOW_TESTS === '1';

/** The bots' equity (TASK-7.8): what decideTag and decideManiac use without an equity option. */
const equity = BOT_EQUITY;

/** A stub generator returning `values` in turn (then 0) and counting calls. */
function stub(...values: number[]) {
  const generator = {
    calls: 0,
    nextUint32: () => values[generator.calls++] ?? 0,
  };
  return generator;
}

const owed = (view: PlayerView): number =>
  view.currentBet - (view.players.find((p) => p.seat === view.seat)?.streetContribution ?? 0);

/** Seat 1's views in the first `hands` hands of the D-5 collection run (seeded TAG at seat 1 against random seats,
 *  seed 61). Every example view is in hands 1-41; the memo gives TAG exactly seededTagPolicy's actions. */
function seatOneViews(hands = 50): PlayerView[] {
  const views: PlayerView[] = [];
  runPlaytest({ hands, seed: 61, size: 6 }, undefined, {
    makePolicy: (code, seat) => {
      if (seat !== 1) return randomMovePolicy(seatGenerator(code, seat));
      return (view) => {
        views.push(view);
        return decideTag(view, { random: botRandom(botDecisionSeed(code, view)), equity });
      };
    },
  });
  return views;
}

describe('Maniac decision', () => {
  it(
    'Maniac draws once only at deviating decisions',
    () => {
      const views = seatOneViews();
      const advices = new Map(views.map((v) => [v, recommend(v, { ...BOT_ADVICE, equity })]));
      const advice = (v: PlayerView) => advices.get(v) as ReturnType<typeof recommend>;
      const check = views.filter((v) => owed(v) === 0 && advice(v).action === 'check');
      const call = views.filter((v) => owed(v) > 0 && advice(v).action === 'call');
      const capped = views.filter((v) => owed(v) > 0 && v.betCount === 4);
      const postflopFold = views.find(
        (v) => v.street !== 'preflop' && owed(v) > 0 && advice(v).action === 'fold',
      ) as PlayerView;
      // Examples A, D, E, B, C, F, G, then a postflop fold (the fold→call deviation).
      const examples = [
        check[0],
        check[1],
        check[7],
        call[3],
        call[1],
        capped[1],
        capped[0],
        postflopFold,
      ].map((v) => v as PlayerView);
      // TASK-16.8: the postflop check examples (A, D, E) have no deviation left; a postflop value check, call or
      // fold then makes one more draw where a bluff rule applies (D and B hold draws: the semi-bluff, at
      // probability 1, fires on any draw). With the high draw B's call deviation fails and its semi-bluff draws.
      const draws: readonly (readonly [high: number, low: number])[] = [
        [0, 0],
        [1, 1],
        [0, 0],
        [2, 1],
        [1, 1],
        [1, 1],
        [1, 1],
        [1, 1],
      ];
      examples.forEach((view, i) => {
        const [high, low] = draws[i] as readonly [number, number];
        const random = stub(4294967295);
        expect(decideManiacTraced(view, { random, equity }).value).toEqual(advice(view).move);
        expect(random.calls).toBe(high);
        const hot = stub(0);
        decideManiac(view, { random: hot, equity });
        expect(hot.calls).toBe(low);
      });

      const exampleA = examples[0] as PlayerView;
      const exampleB = examples[3] as PlayerView;
      const exampleF = examples[5] as PlayerView;
      // A-1: no generator, no deviation.
      expect(decideManiac(exampleB)).toEqual({ seat: 1, type: 'call', amount: 4 });
      // Capped: the aggressive draw falls back to the legal call.
      expect(decideManiac(exampleF, { random: stub(0) })).toEqual({
        seat: 1,
        type: 'call',
        amount: 14,
      });
      // Owed 0 with no legal bet: the advice's check (TASK-16.8: no postflop check deviation is left to draw).
      const noBet = {
        ...exampleA,
        legalActions: exampleA.legalActions.filter((a) => a.type === 'check'),
      };
      const fallback = stub(0);
      expect(decideManiac(noBet, { random: fallback })).toEqual({ seat: 1, type: 'check' });
      expect(fallback.calls).toBe(0);

      const postflopBet = views.find((v) => v.street !== 'preflop' && advice(v).action === 'bet');
      const preflopRaise = views.find(
        (v) => v.street === 'preflop' && advice(v).action === 'raise',
      );
      // TASK-16.8: without deviations or bluff rules the Maniac draws nothing.
      const noDeviations = { ...MANIAC_STYLE, deviations: [], bluffs: new Map() };
      const zeroDraw: [PlayerView, object][] = [
        [postflopBet as PlayerView, {}],
        [preflopRaise as PlayerView, {}],
        ...examples.map((v): [PlayerView, object] => [v, { style: noDeviations }]),
      ];
      for (const [view, extra] of zeroDraw) {
        const random = stub(0);
        expect(decideManiac(view, { random, equity, ...extra })).toEqual(advice(view).move);
        expect(random.calls).toBe(0);
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'checked to on every postflop street an aggressive Maniac bets',
    () => {
      // TASK-16.8: checked to, the Maniac bets only through a bluff rule (the check-to-bet deviation is gone); 120
      // hands give a bluff spot on every street.
      const checkedTo = seatOneViews(120).filter(
        (v) =>
          v.street !== 'preflop' &&
          owed(v) === 0 &&
          recommend(v, { ...BOT_ADVICE, equity }).action === 'check',
      );
      expect(new Set(checkedTo.map((v) => v.street))).toEqual(new Set(['flop', 'turn', 'river']));
      const bluffed = new Set<string>();
      for (const view of checkedTo) {
        const bet = view.legalActions.find((a) => a.type === 'bet');
        if (bet === undefined) continue;
        const decision = decideManiacTraced(view, { random: stub(0) });
        expect(decision.action).toEqual(decision.bluff === null ? decision.value : bet);
        expect(decision.value.type).toBe('check');
        if (decision.bluff !== null) bluffed.add(view.street);
      }
      expect(bluffed).toEqual(new Set(['flop', 'turn', 'river']));
    },
    TEST_TIMEOUT_MS,
  );

  /** SPEC-08's seated run: seats 2 and 4 play the seeded Maniac, the rest seeded TAG. */
  function seatedManiacs(hands: number) {
    const maniacActions: Action[] = [];
    const summary = runPlaytest({ hands, seed: 42, size: 6 }, undefined, {
      makePolicy: (code, seat) =>
        seat === 2 || seat === 4
          ? (view) => {
              const action = decideManiac(view, {
                random: botRandom(botDecisionSeed(code, view)),
              });
              maniacActions.push(action);
              return action;
            }
          : seededTagPolicy(code),
    });
    expect(summary.violations).toBe(0);
    expect(summary.handsPlayed).toBe(hands);
    expect(maniacActions.some((a) => a.type === 'bet')).toBe(true);
  }

  it(
    'seated Maniacs among seeded TAGs break no invariant',
    () => seatedManiacs(20),
    TEST_TIMEOUT_MS,
  );

  // The 200-hand run (A-8) is opt-in: TLH_SLOW_TESTS=1.
  it.runIf(SLOW)(
    'seated Maniacs among seeded TAGs break no invariant over 200 hands',
    () => seatedManiacs(200),
    TEST_TIMEOUT_MS,
  );
});
