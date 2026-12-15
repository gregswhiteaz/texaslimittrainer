import type { ReplayCode } from '../engine/deck';
import type { Action, SeatNumber } from '../engine/hand';
import type { SeatPolicy } from '../engine/player-view';
import type { Xoshiro128 } from '../engine/seeded-random';
import { botDecisionSeed, botRandom, seatGenerator } from '../engine/bot-random';
import { decideStyleTraced } from '../bots/decide';
import { seatLineUp, type LineUpPreset, type LineUpSeat } from '../bots/lineup';
import type { StyleName } from '../bots/style';
import { decideTagTraced } from '../bots/tag';
import type { DecisionSink } from './bet-record';

export { seatGenerator };

/** TAG with the app worker's per-decision generator: botRandom(botDecisionSeed(code, view)). Each decision is
 *  passed to `sink` (style 'TAG') when given. */
export function seededTagPolicy(code: ReplayCode, sink?: DecisionSink): SeatPolicy {
  return (view) => {
    const decision = decideTagTraced(view, { random: botRandom(botDecisionSeed(code, view)) });
    sink?.({ view, style: 'TAG', decision });
    return decision.action;
  };
}

function seededStylePolicy(code: ReplayCode, style: StyleName, sink?: DecisionSink): SeatPolicy {
  return (view) => {
    const decision = decideStyleTraced(view, style, botRandom(botDecisionSeed(code, view)));
    sink?.({ view, style, decision });
    return decision.action;
  };
}

/** M1 seeded random-move policy: uniform over view.legalActions (the engine enforces the 4-bet cap).
 *  Throws RangeError if no action is available (only possible when called for a seat not to act). */
export function randomMovePolicy(rng: Xoshiro128): SeatPolicy {
  return (view) => {
    const allowed = view.legalActions;
    if (allowed.length === 0) throw new RangeError(`Seat ${view.seat} has no action to choose`);
    return allowed[rng.nextInt(allowed.length)] as (typeof allowed)[number];
  };
}

/** Returns actions[0], actions[1], … on successive calls, as given. Once they run out it calls `then(view)`,
 *  or throws RangeError(`No recorded action left for seat ${view.seat}`) if `then` is absent. */
export function scriptedPolicy(actions: readonly Action[], then?: SeatPolicy): SeatPolicy {
  let next = 0;
  return (view) => {
    const action = actions[next];
    if (action !== undefined) {
      next++;
      return action;
    }
    if (then === undefined) throw new RangeError(`No recorded action left for seat ${view.seat}`);
    return then(view);
  };
}

/** Seat s plays seats[s-1]: user (style null) → seededTagPolicy; a bot → decideStyle with its style, deciding with
 *  botRandom(botDecisionSeed(code, view)). Bot seats' decisions go to `sink` when given; the user seat's never. */
export function seatStylesPolicyFactory(
  seats: readonly LineUpSeat[],
): (code: ReplayCode, seat: SeatNumber, sink?: DecisionSink) => SeatPolicy {
  return (code, seat, sink) => {
    const { style } = seats[seat - 1] as LineUpSeat;
    return style === null ? seededTagPolicy(code) : seededStylePolicy(code, style, sink);
  };
}

/** seatStylesPolicyFactory(seatLineUp(preset, size, 1)): seat 1 = user (seededTagPolicy), seats 2..size the
 *  preset's styles. Throws RangeError via seatLineUp for a bad size. */
export function lineUpPolicyFactory(
  preset: LineUpPreset,
  size: number,
): (code: ReplayCode, seat: SeatNumber) => SeatPolicy {
  return seatStylesPolicyFactory(seatLineUp(preset, size, 1));
}
