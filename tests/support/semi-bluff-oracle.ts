// TASK-16.4: an independent oracle for TAG's semi-bluff, written from REQ-110.1/.2/.3/.5. It never calls the bluff
// code (semiBluffTrace, bluffTrace, decideTag), so a re-pinned test still fails if that code is wrong.
import { classifyCombo } from '../../src/advice/ranges';
import { botRandom } from '../../src/engine/bot-random';
import type { Action } from '../../src/engine/hand';
import type { PlayerView } from '../../src/engine/player-view';
// TASK-16.5: the roll is against the probability with TAG's bluff factors.
import { expectedBluffProbability } from './bluff-factor-oracle';
import tagStyle from '../../src/bots/styles/tag.json' with { type: 'json' };

const SEMI_BLUFF_PROBABILITY = (
  tagStyle.bluffs.find((b) => b.rule === 'semi-bluff') as { probability: number }
).probability;

/** TAG's expected flop/turn move: with a Draw, at most 2 live opponents and no own check on the street, a check
 *  with no bet becomes the legal bet and a call or fold facing one bet the legal raise when the seed's first draw
 *  is below the semi-bluff probability; otherwise `value`. */
export function expectedSemiBluffMove(view: PlayerView, value: Action, seed: number): Action {
  if (view.street !== 'flop' && view.street !== 'turn') return value;
  let bets = 0;
  for (const a of view.actions) {
    if (a.street !== view.street) continue;
    if (a.seat === view.seat && a.type === 'check') return value;
    if (a.type === 'bet' || a.type === 'raise') bets++;
  }
  const wanted =
    bets === 0 && value.type === 'check'
      ? 'bet'
      : bets === 1 && (value.type === 'call' || value.type === 'fold')
        ? 'raise'
        : undefined;
  const move = view.legalActions.find((a) => a.type === wanted);
  const opponents = view.players.filter((p) => p.seat !== view.seat && !p.folded).length;
  if (move === undefined || opponents > 2) return value;
  if (classifyCombo(view.holeCards, view.board) !== 'draw') return value;
  return botRandom(seed).nextUint32() <
    expectedBluffProbability(view, SEMI_BLUFF_PROBABILITY) * 2 ** 32
    ? move
    : value;
}
